import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Location from "expo-location";
import { supabase } from "../../lib/supabase";
import { formStyles as styles } from "../../styles/formStyles";

export default function CompleteProfileScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [suburb, setSuburb] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [country, setCountry] = useState("");
  const [postcode, setPostcode] = useState("");
  const [address, setAddress] = useState("");
  const [bio, setBio] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");

  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);

  async function autofillLocation() {
    try {
      setLocating(true);

      const permission = await Location.requestForegroundPermissionsAsync();

      if (permission.status !== "granted") {
        Alert.alert("Permission needed", "Location permission is required");
        setLocating(false);
        return;
      }

      const position = await Location.getCurrentPositionAsync({});
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;

      setLatitude(String(lat));
      setLongitude(String(lng));

      const reverse = await Location.reverseGeocodeAsync({
        latitude: lat,
        longitude: lng,
      });

      const place = reverse?.[0];

      if (place) {
        setSuburb(place.district || place.subregion || place.city || "");
        setCity(place.city || "");
        setStateName(place.region || "");
        setCountry(place.country || "");
        setPostcode(place.postalCode || "");
        setAddress([place.name, place.street].filter(Boolean).join(" "));
      }
    } catch (error: any) {
      Alert.alert("Location error", error?.message || "Could not get location");
    } finally {
      setLocating(false);
    }
  }

  async function handleSaveProfile() {
    if (!userId) {
      Alert.alert("Error", "Missing user ID");
      return;
    }

    if (!fullName.trim()) {
      Alert.alert("Error", "Full name is required");
      return;
    }

    setLoading(true);

    try {
      const parsedLatitude =
        latitude.trim() !== "" ? Number(latitude.trim()) : null;
      const parsedLongitude =
        longitude.trim() !== "" ? Number(longitude.trim()) : null;

      if (latitude.trim() !== "" && Number.isNaN(parsedLatitude)) {
        setLoading(false);
        Alert.alert("Error", "Latitude must be a valid number");
        return;
      }

      if (longitude.trim() !== "" && Number.isNaN(parsedLongitude)) {
        setLoading(false);
        Alert.alert("Error", "Longitude must be a valid number");
        return;
      }

      const { error } = await supabase.from("profiles").upsert({
        id: userId,
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        suburb: suburb.trim() || null,
        city: city.trim() || null,
        state: stateName.trim() || null,
        country: country.trim() || null,
        postcode: postcode.trim() || null,
        address: address.trim() || null,
        latitude: parsedLatitude,
        longitude: parsedLongitude,
        bio: bio.trim() || null,
      });

      setLoading(false);

      if (error) {
        Alert.alert("Error", error.message);
        return;
      }

      Alert.alert("Success", "Profile completed");
      router.replace("/(tabs)/profile");
    } catch (error: any) {
      setLoading(false);
      Alert.alert("Error", error?.message || "Something went wrong");
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View style={styles.container}>
          <Text style={styles.heading}>Complete Profile</Text>
          <Text style={styles.subtitle}>
            Add your personal and location details.
          </Text>

          <TouchableOpacity
            style={styles.button}
            onPress={autofillLocation}
            disabled={locating}
          >
            <Text style={styles.buttonText}>
              {locating ? "Getting Location..." : "Auto Fill My Location"}
            </Text>
          </TouchableOpacity>

          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter full name"
            placeholderTextColor="#94a3b8"
            value={fullName}
            onChangeText={setFullName}
          />

          <Text style={styles.label}>Phone</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter phone number"
            placeholderTextColor="#94a3b8"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />

          <Text style={styles.label}>Suburb</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter suburb"
            placeholderTextColor="#94a3b8"
            value={suburb}
            onChangeText={setSuburb}
          />

          <Text style={styles.label}>City</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter city"
            placeholderTextColor="#94a3b8"
            value={city}
            onChangeText={setCity}
          />

          <Text style={styles.label}>State</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter state"
            placeholderTextColor="#94a3b8"
            value={stateName}
            onChangeText={setStateName}
          />

          <Text style={styles.label}>Country</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter country"
            placeholderTextColor="#94a3b8"
            value={country}
            onChangeText={setCountry}
          />

          <Text style={styles.label}>Postcode</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter postcode"
            placeholderTextColor="#94a3b8"
            value={postcode}
            onChangeText={setPostcode}
          />

          <Text style={styles.label}>Address</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter address"
            placeholderTextColor="#94a3b8"
            value={address}
            onChangeText={setAddress}
          />

          <Text style={styles.label}>Latitude</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter latitude"
            placeholderTextColor="#94a3b8"
            keyboardType="numeric"
            value={latitude}
            onChangeText={setLatitude}
          />

          <Text style={styles.label}>Longitude</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter longitude"
            placeholderTextColor="#94a3b8"
            keyboardType="numeric"
            value={longitude}
            onChangeText={setLongitude}
          />

          <Text style={styles.label}>Bio</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Tell something about yourself"
            placeholderTextColor="#94a3b8"
            value={bio}
            onChangeText={setBio}
            multiline
          />

          <TouchableOpacity
            style={styles.button}
            onPress={handleSaveProfile}
            disabled={loading}
          >
            <Text style={styles.buttonText}>
              {loading ? "Saving..." : "Save Profile"}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}