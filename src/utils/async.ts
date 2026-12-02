/**
 * Resolve com `fallback` se a promessa não terminar dentro de `ms`.
 *
 * As telas não devem ficar presas em um spinner quando a API está
 * inacessível (rede móvel, túnel, servidor fora do ar).
 */
export function withTimeout<T>(
    promise: Promise<T>,
    ms: number,
    fallback: T,
): Promise<T> {
    return new Promise((resolve) => {
        let settled = false
        let timer: ReturnType<typeof setTimeout>

        const finish = (value: T) => {
            if (settled) {
                return
            }

            settled = true
            clearTimeout(timer)
            resolve(value)
        }

        timer = setTimeout(() => finish(fallback), ms)

        promise.then(finish).catch(() => finish(fallback))
    })
}
