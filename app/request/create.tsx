import { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import { supabase } from "../../lib/supabase";

type ReverseGeocodeResult = {
  name?: string | null;
  street?: string | null;
  streetNumber?: string | null;
  city?: string | null;
  district?: string | null;
  subregion?: string | null;
  region?: string | null;
  country?: string | null;
  postalCode?: string | null;
  formattedAddress?: string | null;
};

function buildBestAddress(place: ReverseGeocodeResult) {
  if (place.formattedAddress && place.formattedAddress.trim()) {
    return place.formattedAddress.trim();
  }

  const line1 = [place.streetNumber, place.street].filter(Boolean).join(" ").trim();

  const line2 = [
    place.district,
    place.city,
    place.region,
    place.postalCode,
    place.country,
  ]
    .filter(Boolean)
    .join(", ")
    .trim();

  return [line1, line2].filter(Boolean).join(", ").trim();
}

function pickBestSuburb(place: ReverseGeocodeResult) {
  return place.district || place.subregion || place.city || "";
}

export default function CreateRequestScreen() {
  const { width } = useWindowDimensions();

  const styles = useMemo(() => createStyles(width), [width]);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const [suburb, setSuburb] = useState("");
  const [city, setCity] = useState("");
  const [stateValue, setStateValue] = useState("");
  const [country, setCountry] = useState("");
  const [postcode, setPostcode] = useState("");
  const [address, setAddress] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");

  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);

  const autofillLocation = async () => {
    try {
      setLocationLoading(true);

      const permission = await Location.requestForegroundPermissionsAsync();

      if (permission.status !== "granted") {
        Alert.alert(
          "Permission denied",
          "Location permission is needed to autofill your address."
        );
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const lat = position.coords.latitude;
      const lng = position.coords.longitude;

      setLatitude(String(lat));
      setLongitude(String(lng));

      const results = await Location.reverseGeocodeAsync({
        latitude: lat,
        longitude: lng,
      });

      if (!results.length) {
        Alert.alert(
          "Location found",
          "Latitude and longitude were filled, but address details were not available."
        );
        return;
      }

      const place = results[0] as ReverseGeocodeResult;

      const bestAddress = buildBestAddress(place);
      const bestSuburb = pickBestSuburb(place);

      setAddress(bestAddress || "");
      setSuburb(bestSuburb || "");
      setCity(place.city || "");
      setStateValue(place.region || "");
      setCountry(place.country || "");
      setPostcode(place.postalCode || "");

      Alert.alert("Done", "Location details auto-filled.");
    } catch (error) {
      console.log("Autofill location error:", error);
      Alert.alert("Error", "Could not get your current location.");
    } finally {
      setLocationLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!title.trim()) {
      Alert.alert("Missing title", "Please enter a request title.");
      return;
    }

    const parsedLatitude =
      latitude.trim() === "" ? null : Number(latitude.trim());
    const parsedLongitude =
      longitude.trim() === "" ? null : Number(longitude.trim());

    if (latitude.trim() !== "" && Number.isNaN(parsedLatitude)) {
      Alert.alert("Invalid latitude", "Latitude must be a valid number.");
      return;
    }

    if (longitude.trim() !== "" && Number.isNaN(parsedLongitude)) {
      Alert.alert("Invalid longitude", "Longitude must be a valid number.");
      return;
    }

    try {
      setLoading(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Error", "You must be logged in.");
        return;
      }

      const payload = {
        user_id: user.id,
        title: title.trim(),
        description: description.trim() || null,
        status: "Pending",
        suburb: suburb.trim() || null,
        city: city.trim() || null,
        state: stateValue.trim() || null,
        country: country.trim() || null,
        postcode: postcode.trim() || null,
        address: address.trim() || null,
        latitude: parsedLatitude,
        longitude: parsedLongitude,
      };

      const { error } = await supabase.from("requests").insert([payload]);

      if (error) {
        Alert.alert("Create failed", error.message);
        return;
      }

      Alert.alert("Success", "Request created successfully.");
      router.back();
    } catch (error) {
      console.log("Create request error:", error);
      Alert.alert("Error", "Could not create request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.title}>Create Request</Text>
          <Text style={styles.subtitle}>
            Post a help request for your neighbourhood.
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Title *"
            placeholderTextColor="#8E90B8"
            value={title}
            onChangeText={setTitle}
          />

          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Description"
            placeholderTextColor="#8E90B8"
            value={description}
            onChangeText={setDescription}
            multiline
            textAlignVertical="top"
          />

          <TouchableOpacity
            onPress={autofillLocation}
            disabled={locationLoading}
            activeOpacity={0.85}
            style={styles.autoFillButton}
          >
            <LinearGradient
              colors={["#4FACFE", "#00F2FE"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.autoFillInner}
            >
              {locationLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.autoFillText}>📍 Autofill Location</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <Text style={styles.sectionTitle}>Location Details</Text>

          <TextInput
            style={styles.input}
            placeholder="Address"
            placeholderTextColor="#8E90B8"
            value={address}
            onChangeText={setAddress}
          />

          <TextInput
            style={styles.input}
            placeholder="Suburb"
            placeholderTextColor="#8E90B8"
            value={suburb}
            onChangeText={setSuburb}
          />

          <TextInput
            style={styles.input}
            placeholder="City"
            placeholderTextColor="#8E90B8"
            value={city}
            onChangeText={setCity}
          />

          <TextInput
            style={styles.input}
            placeholder="State"
            placeholderTextColor="#8E90B8"
            value={stateValue}
            onChangeText={setStateValue}
          />

          <TextInput
            style={styles.input}
            placeholder="Country"
            placeholderTextColor="#8E90B8"
            value={country}
            onChangeText={setCountry}
          />

          <TextInput
            style={styles.input}
            placeholder="Postcode"
            placeholderTextColor="#8E90B8"
            value={postcode}
            onChangeText={setPostcode}
            keyboardType="number-pad"
          />

          <TextInput
            style={styles.input}
            placeholder="Latitude"
            placeholderTextColor="#8E90B8"
            value={latitude}
            onChangeText={setLatitude}
            keyboardType="numeric"
          />

          <TextInput
            style={styles.input}
            placeholder="Longitude"
            placeholderTextColor="#8E90B8"
            value={longitude}
            onChangeText={setLongitude}
            keyboardType="numeric"
          />

          <TouchableOpacity
            onPress={handleCreate}
            disabled={loading}
            activeOpacity={0.85}
            style={styles.buttonWrap}
          >
            <LinearGradient
              colors={["#8B8FF8", "#7ED6C3"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.button}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>Create Request</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.back()}
            activeOpacity={0.8}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(width: number) {
  const isSmallPhone = width < 380;
  const isTablet = width >= 768;

  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: "#F7F8FC",
    },

    container: {
      flexGrow: 1,
      backgroundColor: "#F7F8FC",
      paddingHorizontal: isTablet ? 24 : 14,
      paddingVertical: isSmallPhone ? 14 : 20,
      justifyContent: "center",
      alignItems: "center",
    },

    card: {
      width: "100%",
      maxWidth: 680,
      backgroundColor: "#FFFFFF",
      borderRadius: isSmallPhone ? 20 : 24,
      paddingHorizontal: isSmallPhone ? 14 : isTablet ? 26 : 18,
      paddingVertical: isSmallPhone ? 16 : 20,
      borderWidth: 1,
      borderColor: "rgba(110, 120, 160, 0.10)",
      shadowColor: "#000",
      shadowOpacity: 0.05,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
      elevation: 3,
    },

    title: {
      fontSize: isSmallPhone ? 24 : isTablet ? 32 : 28,
      fontWeight: "900",
      color: "#252847",
      marginBottom: 8,
    },

    subtitle: {
      fontSize: isSmallPhone ? 13 : 14,
      color: "#6D7290",
      marginBottom: 20,
      lineHeight: isSmallPhone ? 18 : 20,
    },

    sectionTitle: {
      fontSize: 14,
      fontWeight: "800",
      color: "#4D5578",
      marginBottom: 10,
      marginTop: 4,
    },

    input: {
      width: "100%",
      backgroundColor: "#F5F7FC",
      color: "#252847",
      paddingHorizontal: 14,
      paddingVertical: isSmallPhone ? 12 : 14,
      borderRadius: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: "#E6EAF3",
      fontSize: isSmallPhone ? 13 : 14,
    },

    textArea: {
      minHeight: isSmallPhone ? 110 : 120,
    },

    autoFillButton: {
      width: "100%",
      marginBottom: 14,
    },

    autoFillInner: {
      width: "100%",
      paddingVertical: isSmallPhone ? 12 : 14,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },

    autoFillText: {
      color: "#FFFFFF",
      fontSize: isSmallPhone ? 13 : 14,
      fontWeight: "900",
    },

    buttonWrap: {
      width: "100%",
      marginTop: 8,
    },

    button: {
      width: "100%",
      paddingVertical: isSmallPhone ? 14 : 16,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },

    buttonText: {
      color: "#FFFFFF",
      fontSize: isSmallPhone ? 14 : 15,
      fontWeight: "900",
    },

    secondaryButton: {
      width: "100%",
      marginTop: 12,
      paddingVertical: isSmallPhone ? 12 : 14,
      borderRadius: 16,
      alignItems: "center",
      backgroundColor: "#EEF1F8",
    },

    secondaryButtonText: {
      color: "#4D5578",
      fontSize: isSmallPhone ? 13 : 14,
      fontWeight: "800",
    },
  });
}