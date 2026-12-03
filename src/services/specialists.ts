export type SpecialistAddress = {
    zipcode: string,
    street: string,
    streetNumber: string,
    neighborhood: string,
    city: string,
    state: string,
}

export type Specialist = {
    cpf: string,
    fullName: string,
    specialty: string,
    /** Registro profissional, ex.: "CRM 123456-SP". */
    professionalID: string,
    email: string,
    phone: string,
    rating: number,
    pricePerHour: number,
    distanceToUser: number,
    /** Raio máximo de atendimento domiciliar. */
    maxDistance: number,
    paymentMethods: string[],
    availableToday: boolean,
    /** Endereço base do profissional, usado para calcular a distância. */
    address: SpecialistAddress,
}

/** Campos editáveis na tela de perfil do especialista. */
export type SpecialistProfileInput = Pick<
    Specialist,
    | "fullName"
    | "specialty"
    | "professionalID"
    | "email"
    | "phone"
    | "address"
    | "pricePerHour"
    | "paymentMethods"
>

/** Formato aceito pelo backend nas colunas `pix`, `credito` e `dinheiro`. */
export type PaymentFlags = {
    pix: boolean,
    credito: boolean,
    dinheiro: boolean,
}

export function paymentMethodsToFlags(methods: string[]): PaymentFlags {
    return {
        pix: methods.includes("Pix"),
        credito: methods.includes("Cartão de Crédito"),
        dinheiro: methods.includes("Dinheiro"),
    }
}

const AVAILABLE_SLOTS = ["09:00", "10:30", "14:00", "15:30"]

/** Cache da última busca; a tela de detalhe também usa para abrir rápido. */
let SPECIALISTS: Specialist[] = []

export type SpecialistFilters = {
    /** Valor máximo por hora; `null` desliga o filtro. */
    maxPrice: number | null,
    /** Distância máxima em km; `null` desliga o filtro. */
    maxDistanceKm: number | null,
    availableToday: boolean,
}

export const DEFAULT_FILTERS: SpecialistFilters = {
    maxPrice: null,
    maxDistanceKm: null,
    availableToday: false,
}

export function countActiveFilters(filters: SpecialistFilters): number {
    return (filters.maxPrice !== null ? 1 : 0)
        + (filters.maxDistanceKm !== null ? 1 : 0)
        + (filters.availableToday ? 1 : 0)
}

/** Remove os colchetes que o expo-router coloca em params repetidos. */
function normalizeCPF(cpf: string): string {
    return cpf.replace(/[[\]]/g, "")
}

/**
 * O backend devolve formatos diferentes conforme a rota: a busca já manda
 * `paymentMethods` e `distanceToUser`, o perfil manda as flags `pix`,
 * `credito` e `dinheiro`. Este é o único ponto que conhece os dois formatos.
 */
function normalizeSpecialist(raw: any): Specialist {
    const address = raw?.address ?? {}

    const paymentMethods = Array.isArray(raw?.paymentMethods) && raw.paymentMethods.length > 0
        ? raw.paymentMethods
        : [
            raw?.pix ? "Pix" : null,
            raw?.credito ? "Cartão de Crédito" : null,
            raw?.dinheiro ? "Dinheiro" : null,
        ].filter((method): method is string => method !== null)

    return {
        cpf: String(raw?.cpf ?? ""),
        fullName: raw?.fullName ?? "",
        specialty: raw?.specialty ?? "",
        professionalID: String(raw?.professionalID ?? ""),
        email: raw?.email ?? "",
        phone: String(raw?.phone ?? ""),
        rating: Number(raw?.rating ?? 0),
        pricePerHour: Number(raw?.pricePerHour ?? 0),
        // A busca calcula a distância; o perfil do próprio profissional não.
        distanceToUser: Math.round(
            Number(raw?.distanceToUser ?? raw?.distancia_km ?? 0) * 10
        ) / 10,
        maxDistance: Number(raw?.maxDistance ?? 0),
        paymentMethods,
        availableToday: Boolean(raw?.availableToday),
        address: {
            zipcode: String(address.zipcode ?? address.zipCode ?? ""),
            street: address.street ?? "",
            streetNumber: String(address.streetNumber ?? ""),
            neighborhood: address.neighborhood ?? "",
            city: address.city ?? "",
            state: address.state ?? "",
        },
    }
}

function cacheSpecialist(specialist: Specialist) {
    const index = SPECIALISTS.findIndex((item) => item.cpf === specialist.cpf)

    if (index >= 0) {
        SPECIALISTS[index] = specialist
    } else {
        SPECIALISTS.push(specialist)
    }
}

export async function searchSpecialists(
    query: string,
    filters: SpecialistFilters = DEFAULT_FILTERS,
    userUF: string,
    userLat: number,
    userLng: number
): Promise<Specialist[]> {
    await fillSpecialistsList(userUF, userLat, userLng);

    const term = query.trim().toLowerCase()

    return SPECIALISTS.filter((specialist) => {
        const matchesTerm = !term
            || specialist.fullName.toLowerCase().includes(term)
            || specialist.specialty.toLowerCase().includes(term)

        const matchesPrice = filters.maxPrice === null
            || specialist.pricePerHour <= filters.maxPrice

        const matchesDistance = filters.maxDistanceKm === null
            || specialist.maxDistance <= filters.maxDistanceKm

        const matchesToday = !filters.availableToday || specialist.availableToday

        return matchesTerm && matchesPrice && matchesDistance && matchesToday
    })
}

export async function getSpecialist(cpf: string): Promise<Specialist | null> {
    const id = normalizeCPF(cpf)

    if (!id) {
        return null
    }

    const cached = SPECIALISTS.find((specialist) => specialist.cpf === id)

    return cached ?? fetchSpecialist(id)
}

export async function updateSpecialist(
    cpfNonNormal: string,
    input: SpecialistProfileInput,
): Promise<Specialist | null> {
    const cpf = normalizeCPF(cpfNonNormal)

    if (!cpf) {
        return null
    }

    const { paymentMethods, ...fields } = input

    const response = await fetch(
        `${process.env.EXPO_PUBLIC_USER_API}/specialistUsers/${encodeURIComponent(cpf)}`,
        {
            method: "PATCH",
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                cpf: cpf,
                modifiedFields: {
                    ...fields,
                    ...paymentMethodsToFlags(paymentMethods),
                },
            }),
        },
    )

    if (!response.ok) {
        const body = await response.json().catch(() => null)

        throw new Error(
            body?.message ?? "Não foi possível salvar o perfil. Tente novamente.",
        )
    }

    // Relê o perfil para devolver exatamente o que ficou gravado no banco.
    return fetchSpecialist(cpf)
}

export async function getAvailability(cpf: string, date: string): Promise<string[]> {
    const id = normalizeCPF(cpf)
    if (!id) return []

    try {
        const response = await fetch(
            `${process.env.EXPO_PUBLIC_APPT_API}/appointments/availability/${encodeURIComponent(id)}?date=${date}`,
            { headers: { Accept: "application/json" } },
        )

        if (!response.ok) return []

        const slots = await response.json()
        return Array.isArray(slots) ? slots : []
    } catch (error) {
        console.error("Erro ao buscar disponibilidade:", error)
        return []
    }
}

async function fetchSpecialist(cpf: string): Promise<Specialist | null> {
    try {
        const response = await fetch(
            `${process.env.EXPO_PUBLIC_USER_API}/specialistUsers/cpf/${encodeURIComponent(cpf)}`,
            {
                method: "GET",
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json",
                },
            },
        )

        if (!response.ok) {
            return null
        }

        const data = await response.json()

        // Compatibilidade com versões do backend que respondiam "success".
        if (!data || typeof data !== "object" || !data.cpf) {
            return null
        }

        const specialist = normalizeSpecialist(data)

        cacheSpecialist(specialist)

        return specialist
    } catch (error) {
        console.error("Erro ao buscar especialista:", error)

        return null
    }
}

async function fillSpecialistsList(userUF: string, userLat: number, userLng: number) {
    try {
        const response = await fetch(
            `${process.env.EXPO_PUBLIC_USER_API}/specialistUsers/search/${userUF}/${userLat}/${userLng}`,
            {
                method: "GET",
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json",
                },
            },
        )

        if (!response.ok) {
            return
        }

        const responseJson = await response.json()

        if (!Array.isArray(responseJson)) {
            return
        }

        SPECIALISTS = responseJson.map(normalizeSpecialist)
    } catch (error) {
        console.error("Erro ao buscar especialistas:", error)
    }
}
