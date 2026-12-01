export type InputMask = "cpf" | "date" | "phone" | "cep" | "uf" | "money"

/** Comprimento máximo do valor já formatado. */
export const MASK_MAX_LENGTH: Record<InputMask, number> = {
    cpf: 14,
    date: 10,
    phone: 15,
    cep: 9,
    uf: 2,
    // 5 dígitos inteiros + vírgula + 2 decimais (ex.: "10000,00").
    money: 8,
}

export function digitsOnly(value: string) {
    return value.replace(/\D/g, "")
}

export function applyMask(value: string, mask: InputMask): string {
    switch (mask) {
        case "cpf": {
            const digits = digitsOnly(value).slice(0, 11)

            return digits
                .replace(/(\d{3})(\d)/, "$1.$2")
                .replace(/(\d{3})(\d)/, "$1.$2")
                .replace(/(\d{3})(\d{1,2})$/, "$1-$2")
        }

        case "date": {
            const digits = digitsOnly(value).slice(0, 8)

            return digits
                .replace(/(\d{2})(\d)/, "$1/$2")
                .replace(/(\d{2})(\d)/, "$1/$2")
        }

        case "phone": {
            const digits = digitsOnly(value).slice(0, 11)

            if (!digits) {
                return ""
            }

            if (digits.length <= 2) {
                return `(${digits}`
            }

            const areaCode = digits.slice(0, 2)
            const number = digits.slice(2)
            // Celular tem 9 dígitos; telefone fixo tem 8.
            const prefixLength = digits.length > 10 ? 5 : 4
            const prefix = number.slice(0, prefixLength)
            const suffix = number.slice(prefixLength)

            return `(${areaCode})${prefix}${suffix ? `-${suffix}` : ""}`
        }

        case "cep": {
            const digits = digitsOnly(value).slice(0, 8)

            return digits.replace(/(\d{5})(\d)/, "$1-$2")
        }

        case "uf":
            return value.replace(/[^a-zA-Z]/g, "").slice(0, 2).toUpperCase()

        case "money": {
            // Aceita vírgula ou ponto como separador decimal e guarda sempre vírgula.
            const cleaned = value.replace(/[^\d.,]/g, "").replace(/\./g, ",")
            const [integer = "", ...rest] = cleaned.split(",")
            const whole = integer.slice(0, 5)
            const decimals = rest.join("").slice(0, 2)

            // Só mostra a vírgula depois que o usuário digitar uma.
            return cleaned.includes(",") ? `${whole},${decimals}` : whole
        }
    }
}

/** "150" / "150,5" / "150.5" / "1.234,56" -> 150 / 150.5 / 150.5 / 1234.56 */
export function parseMoney(value: string): number {
    const trimmed = value.trim()

    if (!trimmed) {
        return 0
    }

    // Com vírgula, pontos são separadores de milhar. Sem vírgula, o ponto é decimal.
    const normalized = trimmed.includes(",")
        ? trimmed.replace(/\./g, "").replace(",", ".")
        : trimmed

    const parsed = Number(normalized)

    return Number.isFinite(parsed) ? parsed : 0
}

/** 150 -> "150"; 150.5 -> "150,5"; 150.55 -> "150,55" */
export function formatMoneyInput(value: number): string {
    if (!Number.isFinite(value) || value <= 0) {
        return ""
    }

    const [integer = "0", decimals = ""] = value.toFixed(2).split(".")
    const trimmed = decimals.replace(/0+$/, "")

    return trimmed ? `${integer},${trimmed}` : integer
}
