import { View, Text, StyleSheet } from "react-native"
import { colors } from "../utils/constants/colors"
import Icon from "./Icon"

type FormErrorProps = {
    /** Quando vazio, nada é renderizado. */
    message?: string | null,
}

/** Aviso de erro exibido acima do botão de envio dos formulários. */
export default function FormError({ message }: FormErrorProps) {
    if (!message) {
        return null
    }

    return (
        <View style={styles.container} accessibilityRole="alert">
            <Icon name="alert" size={18} color={colors.red1} />

            <Text style={styles.text}>{message}</Text>
        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        alignItems: "center",
        backgroundColor: colors.red2,
        borderColor: colors.red1,
        borderRadius: 12,
        borderWidth: 1,
        flexDirection: "row",
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        width: "100%",
    },

    text: {
        color: colors.red1,
        flex: 1,
        fontSize: 13.5,
        fontWeight: "600",
        lineHeight: 19,
    },
})
