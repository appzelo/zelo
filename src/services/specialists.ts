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

// Dados temporários até a integração com o backend.
// Basta trocar o corpo das funções por um fetch.
let SPECIALISTS: Specialist[] = [];
//     {
//         id: "1",
//         name: "Dr. Marcos Silva",
//         specialty: "Fisioterapeuta Geriátrico",
//         license: "CRM 123456-SP",
//         email: "marcos.silva@zelo.com.br",
//         phone: "(11) 91234-5678",
//         rating: 4.9,
//         reviews: 48,
//         distanceKm: 2.4,
//         pricePerHour: 150,
//         maxDistanceKm: 10,
//         paymentMethods: ["Pix", "Cartão de Crédito", "Dinheiro"],
//         availableToday: true,
//     },
//     {
//         id: "2",
//         name: "Dra. Clara Silveira",
//         specialty: "Enfermeira Geriatra",
//         license: "COREN 987654-SP",
//         email: "clara.silveira@zelo.com.br",
//         phone: "(11) 92345-6789",
//         rating: 4.9,
//         reviews: 31,
//         distanceKm: 1.8,
//         pricePerHour: 150,
//         maxDistanceKm: 8,
//         paymentMethods: ["Pix", "Dinheiro"],
//         availableToday: true,
//     },
// ]

const AVAILABLE_SLOTS = ["09:00", "10:30", "14:00", "15:30"]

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
    // console.log("Lista de especialistas: ", SPECIALISTS)
    // console.log("CPF enviado para função: ", cpf)
    cpf = cpf.replace("[", "").replace("]", "")
    return SPECIALISTS.find((specialist) => specialist.cpf === cpf) ?? null
}

export async function updateSpecialist(
    cpf: string,
    input: SpecialistProfileInput,
): Promise<Specialist | null> {
    const specialist = SPECIALISTS.find((item) => item.cpf === cpf)

    if (!specialist) {
        return null
    }

    Object.assign(specialist, input)

    return specialist
}

export async function getAvailability(id: string): Promise<string[]> {
    const specialist = await getSpecialist(id)

    return specialist ? AVAILABLE_SLOTS : []
}

async function fillSpecialistsList(userUF: string, userLat:number, userLng: number) {
    await fetch(`${process.env.EXPO_PUBLIC_USER_API}/specialistUsers/search/${userUF}/${userLat}/${userLng}`, {
        method: 'GET',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        }
    })
    .then(async response => {
        const responseJson = await response.json();
        console.log(responseJson)
        if (!Array.isArray(responseJson)) {
            return;
        }

        // O backend ainda não devolve todos os campos usados pelos filtros.
        SPECIALISTS = responseJson.map((specialist): Specialist => ({
            ...specialist,
            rating: specialist.rating ?? 0,
            pricePerHour: specialist.pricePerHour ?? 0,
            paymentMethods: Array.isArray(specialist.paymentMethods)
                ? specialist.paymentMethods
                : [],
            distanceToUser: specialist.distanceToUser ?? 0,
            availableToday: specialist.availableToday ?? false,
            address: {
                zipcode: specialist.address?.zipcode
                    ?? specialist.address?.zipCode
                    ?? "",
                street: specialist.address?.street ?? "",
                streetNumber: specialist.address?.streetNumber ?? "",
                neighborhood: specialist.address?.neighborhood ?? "",
                city: specialist.address?.city ?? "",
                state: specialist.address?.state ?? "",
            },
        }));
    })
}
