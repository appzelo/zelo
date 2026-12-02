import { View, Text, StyleSheet, Pressable, Image, TouchableWithoutFeedback, Keyboard } from "react-native"
import { router } from "expo-router"
import { colors } from "../../utils/constants/colors"
import AppButton from "../../components/AppButton"
import AppInput from "../../components/AppInput"
import { useForm, FormProvider } from "react-hook-form"
import { clearSpecialistSession, setSpecialistSession } from "../../services/session"

export default function Login() {
    type LoginForm = {
        cpf: string,
        pass: string,
    }

    const form = useForm<LoginForm>({
        defaultValues: {
            cpf: "",
            pass: "",
        }
    })

    const onSubmit = async (data: LoginForm) => {
        let [commonLoginPassed, specialistLoginPassed] = [false, false];
        
        await fetch(`${process.env.EXPO_PUBLIC_USER_API}/commonUsers/login`, {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(data)
        })
        .then(async response => {
            const responseJson = await response.json();
            if (responseJson.message !== "Usuário inexistente" && responseJson.message !== "Informações inseridas incorretas") {
                commonLoginPassed = true;
            }
        })

        if (!commonLoginPassed) {
            await fetch(`${process.env.EXPO_PUBLIC_USER_API}/specialistUsers/login`, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data)
            })
            .then(async response => {
                const responseJson = await response.json();
                if (responseJson.message !== "Usuário inexistente" && responseJson.message !== "Informações inseridas incorretas") {
                    specialistLoginPassed = true;
                }
            })
        }

        if (commonLoginPassed) {
            clearSpecialistSession()
            // Entrar leva para a home e remove o login do histórico.
            router.replace({
                pathname: "/home",
                params: {
                    cpf: data.cpf
                }
            });
        } else if (specialistLoginPassed) {
            setSpecialistSession(data.cpf)
            router.replace({
                pathname: "/pro/home",
                params: {
                    cpf: data.cpf
                }
            });
        } else {
            console.log("USUÁRIO NÃO ENCONTRADO")
        }
    }

    return (
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.container}>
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
                            ></AppInput>
                            <View style={styles.passwordGroup}>
                                <AppInput 
                                    name="pass"
                                    showLabel
                                    label="Senha" 
                                    placeholder="Digite sua senha" 
                                    secureTextEntry={true}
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
                        <AppButton text="Entrar" onPress={form.handleSubmit(onSubmit)}></AppButton>
                        <View style={styles.divider}></View>
                        <Text style={styles.signupLabel}>Novo por aqui?</Text>
                        <AppButton text="Criar conta" onPress={() => router.push("/register")} variant="secondary"></AppButton>
                    </View>
                </View>
            </View>
        </TouchableWithoutFeedback>
    )
}

const styles = StyleSheet.create({
    container: {
        alignSelf: "center",
        backgroundColor: colors.white1,
        flex: 1,
        paddingTop: 100,
        paddingHorizontal: "5%",
        width: "100%",
    },
    
    content: {
        flex: 1,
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
        paddingBottom: 70,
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