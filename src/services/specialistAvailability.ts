import { withTimeout } from "../utils/async"

/**
 * Configuração de atendimento do profissional: horário de trabalho por dia
 * da semana, dias bloqueados e raio máximo de deslocamento.
 *
 * A fonte da verdade é o backend (`/specialistAvailability/:cpf`). O cache em
 * memória mantém a tela respondendo rápido e serve de fallback quando o
 * aparelho está sem rede; nesse caso o app continua usando o último valor
 * conhecido (ou o padrão) até conseguir sincronizar de novo.
 */
export type DayAvailability = {
    enabled: boolean,
    /** "HH:MM" */
    start: string,
    /** "HH:MM" */
    end: string,
}

export type SpecialistAvailability = {
    specialistId: string,
    radiusKm: number,
    /** Chave: 0 = domingo ... 6 = sábado. */
    workingHours: Record<number, DayAvailability>,
    /** Dias sem atendimento no formato "AAAA-MM-DD". */
    blockedDates: string[],
}

export const DEFAULT_WORKING_HOURS: Record<number, DayAvailability> = {
    0: { enabled: false, start: "08:00", end: "18:00" },
    1: { enabled: true, start: "08:00", end: "18:00" },
    2: { enabled: true, start: "08:00", end: "18:00" },
    3: { enabled: true, start: "08:00", end: "18:00" },
    4: { enabled: true, start: "08:00", end: "18:00" },
    5: { enabled: true, start: "08:00", end: "18:00" },
    6: { enabled: true, start: "08:00", end: "12:00" },
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const AVAILABILITIES = new Map<string, SpecialistAvailability>()

function cloneWorkingHours(hours: Record<number, DayAvailability>) {
    return Object.fromEntries(
        Object.entries(hours).map(([day, value]) => [Number(day), { ...value }]),
    ) as Record<number, DayAvailability>
}

function cloneAvailability(availability: SpecialistAvailability): SpecialistAvailability {
    return {
        ...availability,
        workingHours: cloneWorkingHours(availability.workingHours),
        blockedDates: [...availability.blockedDates],
    }
}

export function createDefaultSpecialistAvailability(
    specialistId: string,
): SpecialistAvailability {
    return {
        specialistId,
        radiusKm: 10,
        workingHours: cloneWorkingHours(DEFAULT_WORKING_HOURS),
        blockedDates: [],
    }
}

function normalizeDay(value: any, fallback: DayAvailability): DayAvailability {
    const start = typeof value?.start === "string" && TIME_PATTERN.test(value.start)
        ? value.start : fallback.start

    const end = typeof value?.end === "string" && TIME_PATTERN.test(value.end)
        ? value.end : fallback.end

    return {
        enabled: typeof value?.enabled === "boolean"
            ? value.enabled : fallback.enabled,
        start,
        end,
    }
}

/** Aceita o formato do backend e também o formato antigo salvo no app. */
function normalizeAvailability(raw: any, specialistId: string): SpecialistAvailability {
    const workingHoursRaw = raw?.workingHours ?? {}
    const workingHours = {} as Record<number, DayAvailability>

    for (let day = 0; day <= 6; day += 1) {
        const value = workingHoursRaw[day] ?? workingHoursRaw[String(day)]

        workingHours[day] = normalizeDay(value, DEFAULT_WORKING_HOURS[day]!)
    }

    const blockedRaw = Array.isArray(raw?.blockedDates) ? raw.blockedDates : []
    const radius = Number(raw?.radiusKm)

    return {
        specialistId: String(raw?.specialistId ?? raw?.specialistCPF ?? specialistId),
        radiusKm: Number.isFinite(radius)
            ? Math.min(50, Math.max(1, Math.round(radius)))
            : 10,
        workingHours,
        blockedDates: Array.from(new Set<string>(
            blockedRaw.filter(
                (key: unknown): key is string => typeof key === "string" && DATE_PATTERN.test(key),
            ),
        )).sort(),
    }
}

export async function getSpecialistAvailability(
    specialistId: string,
): Promise<SpecialistAvailability> {
    const cached = AVAILABILITIES.get(specialistId)

    if (cached) {
        return cloneAvailability(cached)
    }

    const api = process.env.EXPO_PUBLIC_APPT_API

    if (api) {
        try {
            const response = await withTimeout(
                fetch(
                    `${api}/appointments/specialistAvailability/${encodeURIComponent(specialistId)}`,
                    {
                        method: "GET",
                        headers: {
                            Accept: "application/json",
                            "Content-Type": "application/json",
                        },
                    },
                ),
                8000,
                null,
            )

            if (response?.ok) {
                const data = await response.json()
                const availability = normalizeAvailability(data, specialistId)

                AVAILABILITIES.set(specialistId, availability)

                return cloneAvailability(availability)
            }
        } catch (error) {
            console.error("Erro ao buscar disponibilidade:", error)
        }
    }

    // Sem backend (ou sem registro ainda), a agenda abre com o padrão.
    const initial = createDefaultSpecialistAvailability(specialistId)

    AVAILABILITIES.set(specialistId, initial)

    return cloneAvailability(initial)
}

export async function saveSpecialistAvailability(
    availability: SpecialistAvailability,
): Promise<SpecialistAvailability> {
    const normalized = normalizeAvailability(availability, availability.specialistId)

    // Atualiza o cache antes da rede para a tela responder na hora.
    AVAILABILITIES.set(availability.specialistId, normalized)

    const api = process.env.EXPO_PUBLIC_APPT_API

    if (!api) {
        return cloneAvailability(normalized)
    }

    const response = await withTimeout(
        fetch(
            `${api}/appointments/specialistAvailability/${encodeURIComponent(availability.specialistId)}`,
            {
                method: "PUT",
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    radiusKm: normalized.radiusKm,
                    workingHours: normalized.workingHours,
                    blockedDates: normalized.blockedDates,
                }),
            },
        ),
        8000,
        null,
    )

    if (!response) {
        throw new Error("Tempo esgotado ao sincronizar a disponibilidade.")
    }

    if (!response.ok) {
        const body = await response.json().catch(() => null)

        throw new Error(
            body?.message ?? "Não foi possível sincronizar a disponibilidade.",
        )
    }

    const saved = normalizeAvailability(await response.json(), availability.specialistId)

    AVAILABILITIES.set(availability.specialistId, saved)

    return cloneAvailability(saved)
}
