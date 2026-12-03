import { useEffect, useState } from "react"
import {
    View,
    Text,
    StyleSheet,
    Pressable,
    Image,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
} from "react-native"
import { router } from "expo-router"
import { colors } from "../../utils/constants/colors"
import AppButton from "../../components/AppButton"
import AppInput from "../../components/AppInput"
import FormError from "../../components/FormError"
import { useForm, FormProvider } from "react-hook-form"
import { clearSpecialistSession, setSpecialistSession } from "../../services/session"

type LoginForm = {
    cpf: string,
    pass: string,
}

/** Tenta entrar em uma das áreas. Resposta 200 significa credenciais válidas. */
async function attemptLogin(
    area: "commonUsers" | "specialistUsers",
    data: LoginForm,
) {
    const response = await fetch(
        `${process.env.EXPO_PUBLIC_USER_API}/${area}/login`,
        {
            method: "POST",
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json",
            },
            body: JSON.stringify(data),
        },
    )

    return response.ok
}

export default function Login() {
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const form = useForm<LoginForm>({
        defaultValues: {
            cpf: "",
            pass: "",
        }
    })

    const cpf = form.watch("cpf")
    const pass = form.watch("pass")

    // Ao corrigir os dados, o erro da tentativa anterior deixa de fazer sentido.
    useEffect(() => {
        setError(null)
    }, [cpf, pass])

    function handleEnter() {
        // Limpa também quando a validação dos campos bloqueia o envio.
        setError(null)
        form.handleSubmit(onSubmit)()
    }

    const onSubmit = async (data: LoginForm) => {
        if (submitting) {
            return
        }

        setSubmitting(true)
        setError(null)

        try {
            const commonLoginPassed = await attemptLogin("commonUsers", data)

            if (commonLoginPassed) {
                clearSpecialistSession()
                // Entrar leva para a home e remove o login do histórico.
                router.replace({
                    pathname: "/home",
                    params: {
                        cpf: data.cpf
                    }
                })
                return
            }

            const specialistLoginPassed = await attemptLogin("specialistUsers", data)

            if (specialistLoginPassed) {
                setSpecialistSession(data.cpf)
                router.replace({
                    pathname: "/pro/home",
                    params: {
                        cpf: data.cpf
                    }
                })
                return
            }

            setError("CPF ou senha incorretos. Confira os dados e tente novamente.")
            setSubmitting(false)
        } catch (loginError) {
            console.error("Erro ao entrar:", loginError)
            setError("Não foi possível conectar. Verifique sua internet e tente novamente.")
            setSubmitting(false)
        }
    }

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.content}>
                    <View style={styles.header}>
                        {/* <Text style={styles.title}>ZELO</Text> */}
                        <Image style={styles.zeloImage} source={require("../../assets/zelo.png")}></Image>
                        <Text style={styles.subtitle}>Conforto e cuidado para você.</Text>
                    </View>

                    <FormProvider {...form}>
                        <View style={styles.form}>
                            <AppInput 
                                name="cpf"
                                showLabel
                                label="CPF"
                                placeholder="Digite seu CPF"
                                keyboardType="number-pad"
                                mask="cpf"
                                rules={{ required: "Informe seu CPF." }}
                                required
                            ></AppInput>
                            <View style={styles.passwordGroup}>
                                <AppInput 
                                    name="pass"
                                    showLabel
                                    label="Senha" 
                                    placeholder="Digite sua senha" 
                                    secureTextEntry={true}
                                    rules={{ required: "Informe sua senha." }}
                                    required
                                ></AppInput>

                                <Pressable
                                    style={styles.forgotPassword}
                                    onPress={() => router.push("/forgot-password")}
                                    accessibilityRole="button"
                                >
                                    <Text style={styles.forgotPasswordText}>Esqueci minha senha</Text>
                                </Pressable>
                            </View>
                        </View>
                    </FormProvider>

                </View>

                <View style={styles.footer}>
                    <View style={styles.buttonGroup}>
                        <FormError message={error} />
                        <AppButton
                            text="Entrar"
                            onPress={handleEnter}
                            loading={submitting}
                        ></AppButton>
                        <View style={styles.divider}></View>
                        <Text style={styles.signupLabel}>Novo por aqui?</Text>
                        <AppButton
                            text="Criar conta"
                            onPress={() => router.push("/register")}
                            variant="secondary"
                            disabled={submitting}
                        ></AppButton>
                    </View>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    )
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: colors.white1,
        flex: 1,
        width: "100%",
    },

    scroll: {
        flex: 1,
        width: "100%",
    },

    scrollContent: {
        flexGrow: 1,
        justifyContent: "space-between",
        paddingBottom: 70,
        paddingHorizontal: "5%",
        paddingTop: 100,
    },
    
    content: {
        gap: 25,
    },

    header: {
        alignItems: "center",
        gap: 12,
        paddingBottom: 20,
    },

    title: {
        fontSize: 32,
        fontWeight: "bold",
    },

    zeloImage: {
        borderRadius: 8,
        height: 80,
        width: 80,
    },

    subtitle: {
        color: colors.gray2,
        fontSize: 16,
        fontStyle: "italic",
        fontWeight: "semibold"
    },
    
    form: {
        alignItems: "center",
        gap: 15,
        width: "100%",
    },

    label: {
        alignSelf: "flex-start",
        fontSize: 16,
        fontWeight: "bold",
    },

    input: {
        backgroundColor: colors.white2,
        borderColor: colors.gray1,
        borderRadius: 12,
        borderWidth: 2,
        height: 50,
        paddingLeft: 10,
        width: "100%",
    },

    passwordGroup: {
        width: "100%",
    },

    forgotPassword: {
        marginTop: 20,
    },

    forgotPasswordText: {
        color: colors.blue1,
        fontSize: 16,
        fontWeight: "bold",
        textDecorationLine: "underline",
    },

    footer: {
        alignItems: "center",
        width: "100%",
    },
    
    buttonGroup: {
        gap: 10,
        width: "100%",
    },

    divider: {
        backgroundColor: colors.gray1,
        height: 1,
        margin: 3,
        width: "100%",
    },

    signupLabel: {
        color: colors.gray2,
        fontSize: 16,
        textAlign: "center", 
    },
})