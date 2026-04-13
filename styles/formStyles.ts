import { StyleSheet } from "react-native";
import { Colors } from "../constants/colors";

export const formStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    padding: 16,
  },
  heading: {
    color: Colors.text,
    fontSize: 26,
    fontWeight: "800",
    marginBottom: 6,
  },
  subtitle: {
    color: Colors.subtext,
    fontSize: 14,
    marginBottom: 20,
  },
  label: {
    color: Colors.text,
    fontWeight: "700",
    marginBottom: 8,
    marginTop: 12,
    fontSize: 14,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.inputBg,
    color: Colors.text,
    borderRadius: 14,
    padding: 14,
    fontSize: 15,
  },
  textArea: {
    height: 120,
    textAlignVertical: "top",
  },
  hint: {
    color: Colors.subtext,
    fontSize: 12,
    marginTop: 8,
  },
  button: {
    marginTop: 24,
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  buttonDanger: {
    marginTop: 12,
    backgroundColor: Colors.danger,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  buttonText: {
    color: Colors.text,
    fontWeight: "800",
    fontSize: 16,
  },
});