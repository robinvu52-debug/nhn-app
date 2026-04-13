import { View, Text, TouchableOpacity } from "react-native";
import { requestsStyles as styles } from "../../styles/requestsStyles";

type RequestCardProps = {
  request: {
    id: string;
    title: string;
    description: string | null;
    status: string | null;
    created_at: string | null;
  };
  onEdit?: () => void;
  onDelete?: () => void;
};

function formatDate(value: string | null) {
  if (!value) return "No date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "No date";
  return date.toLocaleDateString();
}

function getStatusColor(status: string | null) {
  switch (status) {
    case "completed":
      return "#22c55e"; // green
    case "in_progress":
      return "#f59e0b"; // orange
    case "pending":
    default:
      return "#6b7280"; // gray
  }
}

export default function RequestCard({
  request,
  onEdit,
  onDelete,
}: RequestCardProps) {
  const statusColor = getStatusColor(request.status);

  return (
    <View style={styles.card}>
      {/* TOP ROW */}
      <View style={styles.metaRow}>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: statusColor + "20" }, // light tint
          ]}
        >
          <Text style={[styles.statusText, { color: statusColor }]}>
            {request.status || "pending"}
          </Text>
        </View>

        <Text style={styles.dateText}>
          {formatDate(request.created_at)}
        </Text>
      </View>

      {/* TITLE */}
      <Text style={styles.title} numberOfLines={1}>
        {request.title}
      </Text>

      {/* DESCRIPTION */}
      <Text style={styles.description} numberOfLines={2}>
        {request.description || "No description"}
      </Text>

      {/* ACTIONS */}
      {(onEdit || onDelete) && (
        <View style={styles.row}>
          {onEdit && (
            <TouchableOpacity style={styles.editButton} onPress={onEdit}>
              <Text style={styles.buttonText}>Edit</Text>
            </TouchableOpacity>
          )}

          {onDelete && (
            <TouchableOpacity style={styles.deleteButton} onPress={onDelete}>
              <Text style={styles.buttonText}>Delete</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}