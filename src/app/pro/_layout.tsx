import { Redirect, Stack } from "expo-router"
import { getSpecialistSession } from "../../services/session"

export default function ProLayout() {
    // Sem sessão de profissional, nenhuma tela de /pro deve abrir por link direto.
    if (!getSpecialistSession()) {
        return <Redirect href="/login" />
    }

    return (
        <Stack
            screenOptions={{
                headerShown: false,
            }}
        />
    )
}
