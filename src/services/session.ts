/**
 * Sessão do profissional logado.
 *
 * O app não persiste sessão entre execuções: o login define o CPF aqui e as
 * telas de /pro leem esse valor até o logout. É o equivalente ao `patient`
 * mantido em memória no serviço do paciente.
 */
let specialistCPF: string | null = null

export function setSpecialistSession(cpf: string) {
    specialistCPF = cpf.replace(/[[\]]/g, "")
}

export function getSpecialistSession(): string | null {
    return specialistCPF
}

export function clearSpecialistSession() {
    specialistCPF = null
}
