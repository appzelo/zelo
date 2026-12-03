import { Specialist, getSpecialist } from "./specialists"
import { dateKey } from "../utils/format"

export type BookingStatus =
    | "pending"
    | "accepted"
    | "in_progress"
    | "completed"
    | "rejected"
    | "cancelled"

export type PaymentStatus = "pending" | "paid"

export type Booking = {
    id: string,
    specialistCPF: string,
    patientCPF: string,
    /** Dia no formato "AAAA-MM-DD". */
    date: string,
    /** Horário no formato "HH:MM". */
    time: string,
    needs: string,
    price: number,
    travelFee: number,
    total: number,
    status: BookingStatus,
    /** Duração combinada do atendimento, em minutos. */
    durationMinutes: number,
    /** Distância até o paciente, em km. */
    distanceKm: number,
    /** Pagamento combinado direto com o profissional. */
    paymentStatus?: PaymentStatus,
    /** Código de 4 dígitos gerado pelo backend para iniciar a consulta. */
    token?: string,
    address: {
        zipCode: string,
        street: string,
        streetNumber: string,
        neighborhood: string,
        city: string,
        state: string
    }
}

export type CreateBookingInput = {
    specialistCPF: string,
    patientCPF: string,
    date: string,
    time: string,
    needs: string,
    address: {
        zipCode: string,
        street: string,
        streetNumber: string,
        neighborhood: string,
        city: string,
        state: string
    }
}

export type BookingTotals = {
    price: number,
    travelFee: number,
    total: number,
}

export const TRAVEL_FEE_PER_KM = 5

/** Intervalo usado pelas telas do paciente para refletir mudanças do profissional. */
export const BOOKING_POLL_MS = 5000

const BOOKINGS: Booking[] = []

/**
 * O backend devolve `date` como ISO e `time` como "HH:MM:SS". As telas
 * comparam com chaves "AAAA-MM-DD" e "HH:MM", então normaliza na entrada.
 */
function normalizeBooking(raw: any): Booking {
    const date = typeof raw?.date === "string"
        ? raw.date.slice(0, 10)
        : dateKey(new Date(raw?.date))

    const address = raw?.address ?? {}

    return {
        id: String(raw?.id ?? ""),
        specialistCPF: String(raw?.specialistCPF ?? ""),
        patientCPF: String(raw?.patientCPF ?? ""),
        date,
        time: String(raw?.time ?? "").slice(0, 5),
        needs: raw?.needs ?? "",
        price: Number(raw?.price ?? 0),
        travelFee: Number(raw?.travelFee ?? 0),
        total: Number(raw?.total ?? 0),
        status: (raw?.status ?? "pending") as BookingStatus,
        durationMinutes: Number(raw?.durationMinutes ?? 0),
        distanceKm: Number(raw?.distanceKm ?? 0),
        paymentStatus: raw?.paymentStatus ?? "pending",
        token: typeof raw?.token === "string" && /^\d{4}$/.test(raw.token)
            ? raw.token : undefined,
        address: {
            zipCode: String(address.zipCode ?? address.zipcode ?? ""),
            street: address.street ?? "",
            streetNumber: String(address.streetNumber ?? ""),
            neighborhood: address.neighborhood ?? "",
            city: address.city ?? "",
            state: address.state ?? "",
        },
    }
}

export function calculateTotals(specialist: Specialist): BookingTotals {
    // A busca já devolve a distância do profissional até o paciente.
    const travelFee = Math.round(specialist.distanceToUser * TRAVEL_FEE_PER_KM)

    return {
        price: specialist.pricePerHour,
        travelFee,
        total: specialist.pricePerHour + travelFee,
    }
}

export type BookingConflict = "patient-day" | "slot-taken"

/**
 * Conflito que impede o agendamento. O backend devolve os mesmos códigos
 * (HTTP 409) quando a integração existir.
 */
export class BookingConflictError extends Error {
    code: BookingConflict

    constructor(code: BookingConflict) {
        super(
            code === "patient-day"
                ? "Paciente já tem atendimento neste dia"
                : "Horário já ocupado",
        )

        this.name = "BookingConflictError"
        this.code = code
    }
}

/** Situações que ainda ocupam a agenda. Recusado e concluído liberam o horário. */
const ACTIVE_STATUSES: BookingStatus[] = ["pending", "accepted", "in_progress"]

type ConflictInput = {
    patientCPF: string,
    specialistCPF: string,
    date: string,
    time: string,
    /** Ignora o próprio agendamento ao revalidar uma solicitação. */
    ignoreBookingId?: string,
}

/**
 * Checa as duas regras da agenda: um atendimento por paciente ao dia e um
 * paciente por horário do profissional. O dia vem antes para a mensagem
 * mostrar a regra mais ampla quando as duas falham.
 */
export function findConflict(input: ConflictInput): BookingConflict | null {
    const active = BOOKINGS.filter(
        (booking) =>
            ACTIVE_STATUSES.includes(booking.status)
            && booking.id !== input.ignoreBookingId,
    )

    const sameDay = active.some(
        (booking) => booking.patientCPF === input.patientCPF && booking.date === input.date,
    )

    if (sameDay) {
        return "patient-day"
    }

    const sameSlot = active.some(
        (booking) =>
            booking.specialistCPF === input.specialistCPF
            && booking.date === input.date
            && booking.time === input.time,
    )

    return sameSlot ? "slot-taken" : null
}

/**
 * Confere o código sem depender de instanceof, que quebra quando o erro
 * atravessa o transpilador.
 */
export function isBookingConflict(error: unknown): error is BookingConflictError {
    const code = (error as BookingConflictError | null)?.code

    return code === "patient-day" || code === "slot-taken"
}

/** Horários já ocupados do profissional naquele dia. */
export async function getBookedTimes(specialistCPF: string, date: string): Promise<string[]> {
    return BOOKINGS
        .filter(
            (booking) =>
                booking.specialistCPF === specialistCPF
                && booking.date === date
                && ACTIVE_STATUSES.includes(booking.status),
        )
        .map((booking) => booking.time)
}

/** Atendimento ativo do paciente naquele dia, se houver. */
export async function getPatientDayBooking(
    patientCPF: string,
    date: string,
): Promise<Booking | null> {
    const booking = BOOKINGS.find(
        (item) =>
            item.patientCPF === patientCPF
            && item.date === date
            && ACTIVE_STATUSES.includes(item.status),
    )

    return booking ? { ...booking } : null
}

export async function createBooking(input: CreateBookingInput): Promise<Booking> {
    const specialist = await getSpecialist(input.specialistCPF)
    console.log("estou criando consulta")
    if (!specialist) {
        throw new Error("Especialista não encontrado")
    }

    const conflict = findConflict(input)
    console.log("conflito: ", conflict)
    if (conflict) {
        throw new BookingConflictError(conflict)
    }
    
    const booking: Booking = {
        id: `booking-${Date.now()}`,
        ...input,
        ...calculateTotals(specialist),
        status: "pending",
        durationMinutes: 60,
        distanceKm: specialist.distanceToUser,
        paymentStatus: "pending"
    }

    BOOKINGS.push(booking)

    notify(booking)

    try {
        const response = await fetch(`${process.env.EXPO_PUBLIC_APPT_API}/appointments`, {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(booking),
        })

        if (response.ok) {
            // O backend gera o token; guarda o mesmo valor no registro local
            // para a tela do paciente já mostrar o código correto.
            const data = await response.json().catch(() => null)
            const token = typeof data?.token === "string" ? data.token : null

            if (token && /^\d{4}$/.test(token)) {
                booking.token = token
                notify(booking)
            }
        } 
        if (!response.ok) {
            console.log("Resposta não ok:", response.status, await response.text())
        }
    } catch (error) {
        console.error("Erro ao salvar atendimento no servidor:", error)
    }

    // Cópia, como em getBooking(): o consumidor não mexe no registro em memória.
    return { ...booking }
}

export async function getBooking(id: string): Promise<Booking | null> {
    const booking = BOOKINGS.find((item) => item.id === id)

    // Cópia: quem consome não mexe no registro em memória sem passar pelo serviço.
    if (booking) {
        return { ...booking }
    }

    // Abrir direto por link não passa pela lista; busca o atendimento no backend.
    return refreshBooking(id)
}

/**
 * Relê o atendimento direto do backend e atualiza o cache local.
 *
 * Diferente de getBooking(), ignora o que está em memória. É usado pelas
 * telas que precisam refletir mudanças feitas em outro aparelho, como o
 * profissional iniciando ou encerrando a consulta.
 */
export async function refreshBooking(id: string): Promise<Booking | null> {
    try {
        const response = await fetch(
            `${process.env.EXPO_PUBLIC_APPT_API}/appointments/getOne/${encodeURIComponent(id)}`,
        )

        if (!response.ok) {
            return null
        }

        const data = await response.json()

        if (!data || typeof data !== "object" || !data.id) {
            return null
        }

        const fetched = normalizeBooking(data)
        const index = BOOKINGS.findIndex((item) => item.id === fetched.id)
        const current = index >= 0 ? BOOKINGS[index] : null
        const changed = !current
            || JSON.stringify(current) !== JSON.stringify(fetched)

        if (index >= 0) {
            BOOKINGS[index] = fetched
        } else {
            BOOKINGS.push(fetched)
        }

        // Só avisa as telas quando algo realmente mudou.
        if (changed) {
            notify(fetched)
        }

        return { ...fetched }
    } catch (error) {
        console.error("Erro ao buscar atendimento:", error)

        return null
    }
}

/**
 * Agendamentos do paciente, do mais antigo para o mais recente.
 * Sem patientCPF, devolve todos.
 */
export async function listBookings(patientCPF?: string): Promise<Booking[]> {
    await fetchAndSyncBookings(patientCPF)

    return BOOKINGS
        .filter((booking) => patientCPF === undefined || booking.patientCPF === patientCPF)
        .map((booking) => ({ ...booking }))
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
}

/** Agenda do profissional, ordenada por data e horário. */
export async function listSpecialistBookings(specialistCPF: string): Promise<Booking[]> {
    await fetchAndSyncBookings(specialistCPF)

    return BOOKINGS
        .filter((booking) => booking.specialistCPF === specialistCPF)
        .map((booking) => ({ ...booking }))
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
}

type BookingListener = (booking: Booking) => void

const LISTENERS = new Map<string, Set<BookingListener>>()

/** Chave do conjunto que recebe todos os agendamentos, usada pela Agenda. */
const ALL_BOOKINGS = "*"

function subscribe(key: string, listener: BookingListener) {
    const listeners = LISTENERS.get(key) ?? new Set<BookingListener>()

    listeners.add(listener)
    LISTENERS.set(key, listeners)

    return () => {
        listeners.delete(listener)

        if (listeners.size === 0) {
            LISTENERS.delete(key)
        }
    }
}

function notify(booking: Booking) {
    const copy = { ...booking }

    LISTENERS.get(booking.id)?.forEach((listener) => listener(copy))
    LISTENERS.get(ALL_BOOKINGS)?.forEach((listener) => listener(copy))
}

/**
 * Avisa quando o status de um agendamento muda (ex.: o profissional aceita
 * a solicitação). Retorna a função para cancelar a inscrição.
 */
export function subscribeBooking(id: string, listener: BookingListener) {
    return subscribe(id, listener)
}

/**
 * Avisa quando qualquer agendamento é criado ou muda de status.
 */
export function subscribeBookings(listener: BookingListener) {
    return subscribe(ALL_BOOKINGS, listener)
}

export async function updateBookingStatus(
    id: string,
    status: BookingStatus,
): Promise<Booking | null> {
    const booking = BOOKINGS.find((item) => item.id === id)

    if (!booking) {
        return null
    }

    const response = await fetch(`${process.env.EXPO_PUBLIC_APPT_API}/appointments/${id}`, {
        method: 'PATCH',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
        // O controller lê o id e os campos do corpo, não da rota.
        body: JSON.stringify({ id, modifiedFields: { status } })
    })

    if (!response.ok) {
        const body = await response.json().catch(() => null)

        throw new Error(
            body?.error ?? body?.message ?? "Não foi possível atualizar o atendimento.",
        )
    }

    booking.status = status

    notify(booking)

    return { ...booking }
}

/**
 * Aceite da solicitação. Revalida os conflitos porque outro paciente pode
 * ter ocupado o horário enquanto o profissional decidia.
 */
export async function acceptBooking(id: string): Promise<Booking> {
    const booking = BOOKINGS.find((item) => item.id === id)

    if (!booking) {
        throw new Error("Solicitação não encontrada")
    }

    const conflict = findConflict({
        patientCPF: booking.patientCPF,
        specialistCPF: booking.specialistCPF,
        date: booking.date,
        time: booking.time,
        ignoreBookingId: booking.id,
    })

    if (conflict) {
        throw new BookingConflictError(conflict)
    }

    return (await updateBookingStatus(id, "accepted"))!
}

export async function rejectBooking(id: string): Promise<Booking> {
    const booking = BOOKINGS.find((item) => item.id === id)

    if (!booking) {
        throw new Error("Solicitação não encontrada")
    }

    return (await updateBookingStatus(id, "rejected"))!
}

export async function cancelBooking(id: string): Promise<Booking> {
    const booking = BOOKINGS.find((item) => item.id === id)

    if (!booking) {
        throw new Error("Solicitação não encontrada")
    }

    return (await updateBookingStatus(id, "cancelled"))!
}

export async function fetchAndSyncBookings(cpf?: string): Promise<void> {
    const base = `${process.env.EXPO_PUBLIC_APPT_API}/appointments/getAll`
    const url = cpf ? `${base}/${encodeURIComponent(cpf)}` : `${base}/`

    try {
        const response = await fetch(url)

        if (!response.ok) {
            return
        }

        const data = await response.json()

        // O backend devolve `null` quando o CPF não tem atendimentos.
        if (!Array.isArray(data)) {
            BOOKINGS.length = 0

            return
        }

        BOOKINGS.length = 0
        BOOKINGS.push(...data.map(normalizeBooking))
    } catch (error) {
        console.error("Erro ao buscar agendamentos do servidor:", error)
    }
}