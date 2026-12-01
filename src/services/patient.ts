export type Patient = {
    cpf: string,
    /** Nome curto, usado nos resumos do app. */
    name: string,
    /** Nome completo, usado na área do especialista. */
    fullName: string,
    /** Data de nascimento no formato "AAAA-MM-DD". */
    birthDate: string,
    gender: string,
    /** Endereço completo já formatado para exibição. */
    address: {
        zipCode: string,
        street: string,
        streetNumber: string,
        neighborhood: string,
        city: string,
        state: string,
        lat: number,
        long: number
    },
    email: string,
    phone: string,
}

/**
 * O backend guarda o endereço como JSON com `zipcode` e devolve `birthDate`
 * como ISO. Normaliza uma vez para o formato usado pelas telas.
 */
function normalizePatient(raw: any): Patient {
    const address = raw?.address ?? {}
    const fullName = raw?.fullName ?? raw?.name ?? ""

    return {
        cpf: String(raw?.cpf ?? ""),
        name: raw?.name ?? formatShortName(fullName),
        fullName,
        birthDate: typeof raw?.birthDate === "string"
            ? raw.birthDate.slice(0, 10)
            : "",
        gender: raw?.gender ?? "",
        address: {
            zipCode: String(address.zipCode ?? address.zipcode ?? ""),
            street: address.street ?? "",
            streetNumber: String(address.streetNumber ?? ""),
            neighborhood: address.neighborhood ?? "",
            city: address.city ?? "",
            state: address.state ?? "",
            lat: Number(address.lat ?? 0),
            long: Number(address.long ?? 0),
        },
        email: raw?.email ?? "",
        phone: String(raw?.phone ?? ""),
    }
}

export async function setPatient(cpf: string): Promise<void> {
    const response = await fetch(`${process.env.EXPO_PUBLIC_USER_API}/commonUsers/${cpf}`, {
        method: 'GET',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        }
    })

    const responseJson = await response.json()

    patient = normalizePatient(responseJson)
}

// Mantido em memória para que as edições do perfil valham durante a sessão.
let patient: Patient;

export function hasPatient(): boolean {
    return !!patient;
}

export async function getPatient(): Promise<Patient> {
    return patient
}

export async function getPatientById(cpf: string): Promise<Patient | null> {
    const id = cpf.replace(/[[\]]/g, "")

    if (!id) {
        return null
    }

    if (patient && patient.cpf === id) {
        return patient
    }

    try {
        const response = await fetch(
            `${process.env.EXPO_PUBLIC_USER_API}/commonUsers/${encodeURIComponent(id)}`,
            {
                method: 'GET',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                }
            },
        )

        if (!response.ok) {
            return null
        }

        const data = await response.json()

        if (!data || typeof data !== "object" || !data.cpf) {
            return null
        }

        return normalizePatient(data)
    } catch (error) {
        console.error("Erro ao buscar paciente:", error)

        return null
    }
}

export async function updatePatient(
    changes: Partial<Omit<Patient, "cpf">>,
): Promise<Patient> {
    patient = { ...patient, ...changes }

    return patient
}

/**
 * Monta o endereço de exibição a partir dos campos separados do cadastro.
 * "Avenida Paulista, 1578 - Bela Vista, São Paulo - SP"
 */
export function formatAddress(
    address: Pick<Patient["address"], "street" | "streetNumber" | "neighborhood" | "city" | "state">,
): string {
    const streetLine = [address.street, address.streetNumber].filter(Boolean).join(", ")
    const cityLine = [address.neighborhood, address.city].filter(Boolean).join(", ")
    const region = [cityLine, address.state].filter(Boolean).join(" - ")

    return [streetLine, region].filter(Boolean).join(" - ")
}

/**
 * Nome curto para os resumos: primeiro e último nome.
 * "Maria das Dores Oliveira" -> "Maria Oliveira"
 */
export function formatShortName(fullName: string): string {
    const parts = fullName.trim().split(/\s+/).filter(Boolean)

    if (parts.length <= 1) {
        return parts[0] ?? ""
    }

    return `${parts[0]} ${parts[parts.length - 1]}`
}
