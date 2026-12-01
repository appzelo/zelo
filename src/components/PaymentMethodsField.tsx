import { View, Text, Pressable, StyleSheet } from "react-native"
import { Controller, useFormContext } from "react-hook-form"
import type { RegisterOptions } from "react-hook-form"
import { colors } from "../utils/constants/colors"
import Icon, { IconName } from "./Icon"

/** Rótulos iguais aos devolvidos pela API em `paymentMethods`. */
export const PAYMENT_METHODS: {
    value: string,
    label: string,
    hint: string,
    icon: IconName,
}[] = [
    {
        value: "Pix",
        label: "Pix",
        hint: "Transferência instantânea",
        icon: "qr-code",
    },
    {
        value: "Cartão de Crédito",
        label: "Cartão de Crédito",
        hint: "Crédito à vista",
        icon: "card",
    },
    {
        value: "Dinheiro",
        label: "Dinheiro",
        hint: "Pagamento presencial",
        icon: "cash",
    },
]

type PaymentMethodsFieldProps = {
    name: string,
    rules?: RegisterOptions,
}

/**
 * Seleção múltipla das formas de pagamento aceitas pelo profissional.
 * Guarda no formulário um array com os rótulos usados pela API.
 */
export default function PaymentMethodsField({
    name,
    rules,
}: PaymentMethodsFieldProps) {
    const { control } = useFormContext()

    return (
        <Controller
            name={name}
            control={control}
            rules={rules}
            render={({ field: { value, onChange }, fieldState: { error } }) => {
                const selected: string[] = Array.isArray(value) ? value : []

                function toggle(method: string) {
                    onChange(selected.includes(method)
                        ? selected.filter((item) => item !== method)
                        : [...selected, method])
                }

                return (
                    <View style={styles.container}>
                        <Text style={styles.label}>
                            Formas de pagamento
                            <Text style={styles.required}> *</Text>
                        </Text>

                        <View style={styles.list}>
                            {PAYMENT_METHODS.map((method) => {
                                const active = selected.includes(method.value)

                                return (
                                    <Pressable
                                        key={method.value}
                                        style={[styles.row, active && styles.rowActive]}
                                        onPress={() => toggle(method.value)}
                                        accessibilityRole="checkbox"
                                        accessibilityState={{ checked: active }}
                                    >
                                        <View style={[
                                            styles.iconBox,
                                            active && styles.iconBoxActive,
                                        ]}>
                                            <Icon
                                                name={method.icon}
                                                size={18}
                                                color={active ? colors.green1 : colors.gray2}
                                            />
                                        </View>

                                        <View style={styles.text}>
                                            <Text style={[
                                                styles.title,
                                                active && styles.titleActive,
                                            ]}>
                                                {method.label}
                                            </Text>
                                            <Text style={styles.hint}>{method.hint}</Text>
                                        </View>

                                        <View style={[
                                            styles.checkbox,
                                            active && styles.checkboxActive,
                                        ]}>
                                            {active && (
                                                <Text style={styles.checkboxMark}>✓</Text>
                                            )}
                                        </View>
                                    </Pressable>
                                )
                            })}
                        </View>

                        {error?.message && (
                            <Text style={styles.errorText}>{error.message}</Text>
                        )}
                    </View>
                )
            }}
        />
    )
}

const styles = StyleSheet.create({
    container: {
        gap: 8,
        width: "100%",
    },

    label: {
        alignSelf: "flex-start",
        fontSize: 16,
        fontWeight: "bold",
    },

    required: {
        color: colors.red1,
    },

    list: {
        gap: 8,
    },

    row: {
        alignItems: "center",
        backgroundColor: colors.white1,
        borderColor: colors.gray1,
        borderRadius: 12,
        borderWidth: 1.5,
        flexDirection: "row",
        gap: 12,
        padding: 12,
    },

    rowActive: {
        backgroundColor: colors.green3,
        borderColor: colors.green1,
    },

    iconBox: {
        alignItems: "center",
        backgroundColor: colors.gray3,
        borderRadius: 18,
        height: 36,
        justifyContent: "center",
        width: 36,
    },

    iconBoxActive: {
        backgroundColor: colors.green2,
    },

    text: {
        flex: 1,
        gap: 2,
    },

    title: {
        color: colors.dark1,
        fontSize: 14,
        fontWeight: "bold",
    },

    titleActive: {
        color: colors.green1,
    },

    hint: {
        color: colors.gray2,
        fontSize: 12,
    },

    checkbox: {
        alignItems: "center",
        borderColor: colors.gray1,
        borderRadius: 6,
        borderWidth: 1.5,
        height: 22,
        justifyContent: "center",
        width: 22,
    },

    checkboxActive: {
        backgroundColor: colors.green1,
        borderColor: colors.green1,
    },

    checkboxMark: {
        color: colors.white2,
        fontSize: 13,
        fontWeight: "bold",
    },

    errorText: {
        color: colors.red1,
        fontSize: 12.5,
        fontWeight: "600",
    },
})
