import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
  ScrollView,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import Colors from "@/constants/colors";

export default function RegisterScreen() {
  const { register, sendCode } = useAuth();
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme();
  const C = scheme === "dark" ? Colors.dark : Colors.light;

  const [step, setStep] = useState<"email" | "details">("email");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [code, setCode] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSendCode = async () => {
    setError("");
    if (!email.trim()) {
      setError("Введите email");
      return;
    }
    setLoading(true);
    try {
      await sendCode(email.trim().toLowerCase());
      setStep("details");
    } catch (e: any) {
      setError(e.message || "Не удалось отправить код");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    setError("");
    if (!username.trim() || !password || !code.trim()) {
      setError("Заполните все поля");
      return;
    }
    if (password !== confirmPassword) {
      setError("Пароли не совпадают");
      return;
    }
    if (password.length < 6) {
      setError("Пароль должен быть не менее 6 символов");
      return;
    }
    setLoading(true);
    try {
      await register(username.trim(), email.trim().toLowerCase(), password, code.trim());
      router.replace("/(tabs)");
    } catch (e: any) {
      setError(e.message || "Не удалось зарегистрироваться");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: C.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            onPress={() =>
              step === "details" ? setStep("email") : router.back()
            }
            style={[styles.backBtn]}
          >
            <Feather name="arrow-left" size={22} color={C.tint} />
          </Pressable>

          <View style={styles.header}>
            <View style={[styles.logoBox, { backgroundColor: C.tint }]}>
              <Feather name="user-plus" size={34} color="#fff" />
            </View>
            <Text style={[styles.title, { color: C.text, fontFamily: "Inter_700Bold" }]}>
              {step === "email" ? "Регистрация" : "Детали"}
            </Text>
            <Text
              style={[
                styles.subtitle,
                { color: C.textSecondary, fontFamily: "Inter_400Regular" },
              ]}
            >
              {step === "email"
                ? "Введите email для получения кода"
                : `Код отправлен на ${email}`}
            </Text>
          </View>

          <View style={styles.form}>
            {error ? (
              <View
                style={[
                  styles.errorBox,
                  {
                    backgroundColor: C.danger + "18",
                    borderColor: C.danger + "40",
                  },
                ]}
              >
                <Feather name="alert-circle" size={16} color={C.danger} />
                <Text
                  style={[
                    styles.errorText,
                    { color: C.danger, fontFamily: "Inter_400Regular" },
                  ]}
                >
                  {error}
                </Text>
              </View>
            ) : null}

            {step === "email" ? (
              <>
                <View
                  style={[
                    styles.inputContainer,
                    {
                      backgroundColor: C.inputBackground,
                      borderColor: C.border,
                    },
                  ]}
                >
                  <Feather
                    name="mail"
                    size={18}
                    color={C.textTertiary}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={[
                      styles.input,
                      { color: C.text, fontFamily: "Inter_400Regular" },
                    ]}
                    placeholder="Email"
                    placeholderTextColor={C.textTertiary}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    value={email}
                    onChangeText={(t) => {
                      setEmail(t);
                      setError("");
                    }}
                    returnKeyType="done"
                    onSubmitEditing={handleSendCode}
                  />
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    { backgroundColor: C.tint, opacity: pressed ? 0.85 : 1 },
                  ]}
                  onPress={handleSendCode}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text
                      style={[
                        styles.primaryBtnText,
                        { fontFamily: "Inter_600SemiBold" },
                      ]}
                    >
                      Получить код
                    </Text>
                  )}
                </Pressable>
              </>
            ) : (
              <>
                <View
                  style={[
                    styles.inputContainer,
                    {
                      backgroundColor: C.inputBackground,
                      borderColor: C.border,
                    },
                  ]}
                >
                  <Feather
                    name="hash"
                    size={18}
                    color={C.textTertiary}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={[
                      styles.input,
                      { color: C.text, fontFamily: "Inter_400Regular" },
                    ]}
                    placeholder="Код из письма"
                    placeholderTextColor={C.textTertiary}
                    keyboardType="number-pad"
                    value={code}
                    onChangeText={(t) => {
                      setCode(t);
                      setError("");
                    }}
                  />
                </View>
                <View
                  style={[
                    styles.inputContainer,
                    {
                      backgroundColor: C.inputBackground,
                      borderColor: C.border,
                    },
                  ]}
                >
                  <Feather
                    name="user"
                    size={18}
                    color={C.textTertiary}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={[
                      styles.input,
                      { color: C.text, fontFamily: "Inter_400Regular" },
                    ]}
                    placeholder="Имя пользователя"
                    placeholderTextColor={C.textTertiary}
                    autoCapitalize="none"
                    value={username}
                    onChangeText={(t) => {
                      setUsername(t);
                      setError("");
                    }}
                  />
                </View>
                <View
                  style={[
                    styles.inputContainer,
                    {
                      backgroundColor: C.inputBackground,
                      borderColor: C.border,
                    },
                  ]}
                >
                  <Feather
                    name="lock"
                    size={18}
                    color={C.textTertiary}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={[
                      styles.input,
                      { color: C.text, fontFamily: "Inter_400Regular" },
                    ]}
                    placeholder="Пароль"
                    placeholderTextColor={C.textTertiary}
                    secureTextEntry={!showPass}
                    value={password}
                    onChangeText={(t) => {
                      setPassword(t);
                      setError("");
                    }}
                  />
                  <Pressable
                    onPress={() => setShowPass(!showPass)}
                    style={styles.eyeBtn}
                  >
                    <Feather
                      name={showPass ? "eye-off" : "eye"}
                      size={18}
                      color={C.textTertiary}
                    />
                  </Pressable>
                </View>
                <View
                  style={[
                    styles.inputContainer,
                    {
                      backgroundColor: C.inputBackground,
                      borderColor: C.border,
                    },
                  ]}
                >
                  <Feather
                    name="lock"
                    size={18}
                    color={C.textTertiary}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={[
                      styles.input,
                      { color: C.text, fontFamily: "Inter_400Regular" },
                    ]}
                    placeholder="Повторите пароль"
                    placeholderTextColor={C.textTertiary}
                    secureTextEntry={!showPass}
                    value={confirmPassword}
                    onChangeText={(t) => {
                      setConfirmPassword(t);
                      setError("");
                    }}
                    returnKeyType="done"
                    onSubmitEditing={handleRegister}
                  />
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    { backgroundColor: C.tint, opacity: pressed ? 0.85 : 1 },
                  ]}
                  onPress={handleRegister}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text
                      style={[
                        styles.primaryBtnText,
                        { fontFamily: "Inter_600SemiBold" },
                      ]}
                    >
                      Создать аккаунт
                    </Text>
                  )}
                </Pressable>
              </>
            )}
          </View>

          <View style={styles.footer}>
            <Text
              style={[
                styles.footerText,
                { color: C.textSecondary, fontFamily: "Inter_400Regular" },
              ]}
            >
              Уже есть аккаунт?
            </Text>
            <Pressable onPress={() => router.back()}>
              <Text
                style={[
                  styles.linkText,
                  { color: C.tint, fontFamily: "Inter_600SemiBold" },
                ]}
              >
                {" "}Войти
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingVertical: 16,
    justifyContent: "space-between",
    minHeight: "100%" as any,
  },
  backBtn: {
    alignSelf: "flex-start",
    padding: 8,
    marginLeft: -8,
    marginBottom: 8,
  },
  header: { alignItems: "center", gap: 10, marginBottom: 32 },
  logoBox: {
    width: 72,
    height: 72,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  title: { fontSize: 28 },
  subtitle: { fontSize: 15, textAlign: "center" },
  form: { gap: 14 },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: { flex: 1, fontSize: 14 },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 54,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 16 },
  eyeBtn: { padding: 4 },
  primaryBtn: {
    height: 54,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  primaryBtnText: { color: "#fff", fontSize: 17 },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    paddingTop: 24,
  },
  footerText: { fontSize: 15 },
  linkText: { fontSize: 15 },
});
