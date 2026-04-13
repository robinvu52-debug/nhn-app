import { StyleSheet } from "react-native";
import { Colors } from "../constants/colors";

export const requestsStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.background,
    paddingHorizontal: 24,
  },

  listContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 36,
  },

  emptyListContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 36,
    justifyContent: "center",
  },

  headerBlock: {
    marginBottom: 22,
    alignItems: "center",
  },

  headerRow: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },

  headerTextWrap: {
    width: "100%",
    alignItems: "center",
    marginBottom: 16,
  },

  headerTitle: {
    color: Colors.text,
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: 0.2,
    textAlign: "center",
    marginBottom: 8,
  },

  headerSubtitle: {
    color: Colors.subtext,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    maxWidth: 320,
  },

  addButton: {
    minWidth: 170,
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: Colors.primary,
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },

  addButtonText: {
    color: Colors.white,
    fontWeight: "800",
    fontSize: 15,
    letterSpacing: 0.3,
  },

  statsCard: {
    width: "100%",
    backgroundColor: Colors.card,
    borderRadius: 24,
    paddingVertical: 18,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },

  statItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  statNumber: {
    color: Colors.text,
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 4,
  },

  statLabel: {
    color: Colors.subtext,
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },

  sectionTitle: {
    color: Colors.text,
    fontSize: 17,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 14,
  },

  card: {
    backgroundColor: Colors.card,
    borderRadius: 24,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },

  title: {
    color: Colors.text,
    fontSize: 19,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 10,
  },

  description: {
    color: Colors.subtext,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    marginBottom: 12,
  },

  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },

  statusBadge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },

  statusText: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "capitalize",
    letterSpacing: 0.2,
  },

  dateText: {
    color: Colors.subtext,
    fontSize: 12,
    fontWeight: "600",
  },

  row: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },

  editButton: {
    flex: 1,
    backgroundColor: Colors.primary,
    paddingVertical: 13,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },

  deleteButton: {
    flex: 1,
    backgroundColor: Colors.danger,
    paddingVertical: 13,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },

  buttonText: {
    color: Colors.white,
    fontWeight: "800",
    fontSize: 14,
    letterSpacing: 0.2,
  },

  emptyTitle: {
    color: Colors.text,
    fontSize: 24,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 10,
  },

  emptyText: {
    color: Colors.subtext,
    fontSize: 15,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 18,
    maxWidth: 300,
  },
});