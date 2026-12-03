import { View, Text, Pressable, ActivityIndicator, StyleSheet } from "react-native"
import { colors } from "../utils/constants/colors"
import Icon, { IconName } from "./Icon"

type AppButtonProps = {
	text: string,
	onPress?: () => void,
	variant?: "primary" | "secondary" | "danger",
	icon?: IconName,
	disabled?: boolean,
	/** Mostra o indicador de carregamento e bloqueia novos toques. */
	loading?: boolean,
}

export default function AppButton({
	text,
	onPress,
	variant = "primary",
	icon,
	disabled = false,
	loading = false,
}: AppButtonProps) {
	const primary = variant === "primary"
	const blocked = disabled || loading
	const iconColor = primary
		? colors.white2
		: variant === "danger" ? colors.red1 : colors.blue1

	return (
		<Pressable 
			style={[
				styles.button, 
				primary && styles.primaryButton,
				variant === "secondary" && styles.secondaryButton,
				variant === "danger" && styles.dangerButton,
				blocked && styles.disabled,
			]} 
			onPress={onPress}
			disabled={blocked}
			accessibilityRole="button"
			accessibilityState={{ disabled: blocked, busy: loading }}
		>
			<View style={styles.content}>
				{loading ? (
					<ActivityIndicator size="small" color={iconColor} />
				) : icon ? (
					<Icon
						name={icon}
						size={18}
						color={iconColor}
					/>
				) : null}
				<Text 
					style={[
						styles.buttonText, 
						primary && styles.primaryText,
						variant === "secondary" && styles.secondaryText,
						variant === "danger" && styles.dangerText,
					]}
				>
					{text}
				</Text>
			</View>
    	</Pressable>
	)
}

const styles = StyleSheet.create({
    button: {
        alignItems: "center",
        alignSelf: "center",
        borderRadius: 12,
        height: 56,
        justifyContent: "center",
        width: "100%",
    },

	content: {
		alignItems: "center",
		flexDirection: "row",
		gap: 8,
	},

    buttonText: {
        fontSize: 18,
        fontWeight: "bold"
    },

	primaryButton: {
        backgroundColor: colors.blue1,
	},

	primaryText: {
        color: colors.white2,
	},

	secondaryButton: {
        backgroundColor: colors.white2,
        borderColor: colors.blue1,
        borderWidth: 2,
	},

	secondaryText: {
        color: colors.blue1,
	},

	dangerButton: {
        backgroundColor: colors.white2,
        borderColor: colors.red1,
        borderWidth: 2,
	},

	dangerText: {
        color: colors.red1,
	},

	disabled: {
		opacity: 0.45,
	},
})
