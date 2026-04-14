import { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  useWindowDimensions,
  Linking,
  ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import ResponsiveContainer from "../components/ui/ResponsiveContainer";
import ResponsiveCard from "../components/ui/ResponsiveCard";

type ReviewItem = {
  id: string;
  name: string;
  suburb: string;
  rating: number;
  text: string;
};

const reviews: ReviewItem[] = [
  {
    id: "1",
    name: "Sarah M.",
    suburb: "Belmore",
    rating: 5,
    text: "Very easy to use. I found local help quickly and the messaging system made everything simple.",
  },
  {
    id: "2",
    name: "Daniel R.",
    suburb: "Burwood",
    rating: 5,
    text: "The nearby request feed saves time. Good idea and clean experience.",
  },
  {
    id: "3",
    name: "Priya K.",
    suburb: "Strathfield",
    rating: 4,
    text: "Boosted requests and direct chat make urgent community support much faster.",
  },
];

function renderStars(rating: number) {
  return "★".repeat(rating) + "☆".repeat(5 - rating);
}

export default function ContactScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 980;
  const isTablet = width >= 680 && width < 980;
  const isPhone = width < 680;

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const averageRating = useMemo(() => {
    if (!reviews.length) return 0;
    return (
      reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length
    ).toFixed(1);
  }, []);

  const submitContactForm = async () => {
    if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) {
      Alert.alert("Missing fields", "Please fill in all contact form fields.");
      return;
    }

    setSending(true);

    setTimeout(() => {
      setSending(false);
      Alert.alert(
        "Message sent",
        "Your contact request has been submitted successfully."
      );
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
    }, 900);
  };

  const openEmail = async () => {
    const url = "mailto:support@neighbourhoodhelpnetwork.com";
    const supported = await Linking.canOpenURL(url);

    if (supported) {
      await Linking.openURL(url);
    } else {
      Alert.alert("Unavailable", "Email link could not be opened on this device.");
    }
  };

  const openPhone = async () => {
    const url = "tel:+611300123456";
    const supported = await Linking.canOpenURL(url);

    if (supported) {
      await Linking.openURL(url);
    } else {
      Alert.alert("Unavailable", "Phone link could not be opened on this device.");
    }
  };

  const openInstagram = async () => {
    const url =
      "https://www.instagram.com/nhn.32300323?igsh=Y2o3eDYwdnd6Mmp2&utm_source=qr";
    const supported = await Linking.canOpenURL(url);

    if (supported) {
      await Linking.openURL(url);
    } else {
      Alert.alert("Unavailable", "Could not open Instagram.");
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <ResponsiveContainer maxWidth={1220} contentStyle={styles.pageContent}>
          <LinearGradient
            colors={["#7863F1", "#56B7F1", "#74D692"]}
            start={{ x: 0, y: 0.1 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}
          >
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>Business & Support</Text>
            </View>

            <Text
              style={[
                styles.heroTitle,
                { fontSize: isDesktop ? 38 : isTablet ? 34 : 30 },
              ]}
            >
              Contact Us
            </Text>

            <Text style={styles.heroSubtitle}>
              Reach the team, view company details, read customer feedback, and
              send support or business enquiries in one place.
            </Text>

            <View
              style={[
                styles.heroStatsRow,
                { flexDirection: isTablet || isDesktop ? "row" : "column" },
              ]}
            >
              <View style={[styles.heroStatBox, styles.heroStatLavender]}>
                <Text style={styles.heroStatValue}>24h</Text>
                <Text style={styles.heroStatLabel}>Response target</Text>
              </View>

              <View style={[styles.heroStatBox, styles.heroStatBlue]}>
                <Text style={styles.heroStatValue}>{averageRating}</Text>
                <Text style={styles.heroStatLabel}>Average rating</Text>
              </View>

              <View style={[styles.heroStatBox, styles.heroStatWarm]}>
                <Text style={styles.heroStatValue}>NSW</Text>
                <Text style={styles.heroStatLabel}>Service coverage</Text>
              </View>
            </View>
          </LinearGradient>

          <View
            style={[
              styles.topGrid,
              { flexDirection: isDesktop ? "row" : "column" },
            ]}
          >
            <ResponsiveCard
              style={[styles.formCard, isDesktop && styles.formCardWide]}
            >
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Send Us a Message</Text>
                <Text style={styles.sectionMini}>contact</Text>
              </View>

              <Text style={styles.sectionText}>
                Use this form for support, partnerships, business enquiries, or
                feedback about the service.
              </Text>

              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Your name"
                placeholderTextColor="#8A90AE"
                style={styles.input}
              />

              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="Your email"
                placeholderTextColor="#8A90AE"
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.input}
              />

              <TextInput
                value={subject}
                onChangeText={setSubject}
                placeholder="Subject"
                placeholderTextColor="#8A90AE"
                style={styles.input}
              />

              <TextInput
                value={message}
                onChangeText={setMessage}
                placeholder="Write your message"
                placeholderTextColor="#8A90AE"
                style={[styles.input, styles.textArea]}
                multiline
                textAlignVertical="top"
              />

              <TouchableOpacity
                activeOpacity={0.9}
                onPress={submitContactForm}
                disabled={sending}
                style={styles.primaryButton}
              >
                <LinearGradient
                  colors={["#7C5CFF", "#5E7BFF"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.primaryButtonInner}
                >
                  <Text style={styles.primaryButtonText}>
                    {sending ? "Sending..." : "Submit Message"}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </ResponsiveCard>

            <ResponsiveCard
              style={[styles.companyCard, isDesktop && styles.formCardNarrow]}
            >
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Company Info</Text>
                <Text style={styles.sectionMini}>business</Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Business Name</Text>
                <Text style={styles.infoValue}>Neighbourhood Help Network</Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>A.B.N.</Text>
                <Text style={styles.infoValue}>12 345 678 901</Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Support Email</Text>
                <Text style={styles.infoValue}>
                  support@neighbourhoodhelpnetwork.com
                </Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Phone</Text>
                <Text style={styles.infoValue}>1300 123 456</Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Hours</Text>
                <Text style={styles.infoValue}>Mon–Fri, 9:00 AM – 6:00 PM</Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Service Area</Text>
                <Text style={styles.infoValue}>Sydney and surrounding suburbs</Text>
              </View>

              <View
                style={[
                  styles.quickActionsRow,
                  { flexDirection: isPhone ? "column" : "row" },
                ]}
              >
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={openEmail}
                  activeOpacity={0.88}
                >
                  <Text style={styles.secondaryButtonText}>Email</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={openPhone}
                  activeOpacity={0.88}
                >
                  <Text style={styles.secondaryButtonText}>Call</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.socialSection}>
                <Text style={styles.socialTitle}>Follow Us</Text>

                <View style={styles.socialRow}>
                  <TouchableOpacity
                    style={styles.socialButton}
                    onPress={openInstagram}
                    activeOpacity={0.88}
                  >
                    <Text style={styles.socialText}>Instagram</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.socialButton}
                    onPress={openInstagram}
                    activeOpacity={0.88}
                  >
                    <Text style={styles.socialText}>Facebook</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.socialButton}
                    onPress={openInstagram}
                    activeOpacity={0.88}
                  >
                    <Text style={styles.socialText}>Twitter</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.socialButton}
                    onPress={openInstagram}
                    activeOpacity={0.88}
                  >
                    <Text style={styles.socialText}>LinkedIn</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ResponsiveCard>
          </View>

          <View
            style={[
              styles.middleGrid,
              { flexDirection: isDesktop ? "row" : "column" },
            ]}
          >
            <ResponsiveCard
              style={[styles.aboutCard, isDesktop && styles.middleWide]}
            >
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>About the Service</Text>
                <Text style={styles.sectionMini}>overview</Text>
              </View>

              <Text style={styles.sectionText}>
                Neighbourhood Help Network is designed to connect people needing
                help with people nearby who can respond quickly. It combines local
                requests, direct messaging, boosted visibility, and urgent request
                highlighting into one platform.
              </Text>

              <View style={styles.featureList}>
                <Text style={styles.featureItem}>• Nearby help discovery</Text>
                <Text style={styles.featureItem}>• Direct messaging between users</Text>
                <Text style={styles.featureItem}>• Boosted request visibility</Text>
                <Text style={styles.featureItem}>• Faster urgent response flow</Text>
                <Text style={styles.featureItem}>• Reduced user effort and travel time</Text>
              </View>
            </ResponsiveCard>

            <ResponsiveCard
              style={[styles.mapCard, isDesktop && styles.middleNarrow]}
            >
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Service Map</Text>
                <Text style={styles.sectionMini}>coverage</Text>
              </View>

              <View style={styles.mapPlaceholder}>
                <Text style={styles.mapEmoji}>📍</Text>
                <Text style={styles.mapTitle}>Sydney Service Area</Text>
                <Text style={styles.mapText}>
                  Belmore, Burwood, Strathfield, Ashfield, Parramatta, Chatswood,
                  Lane Cove and nearby suburbs.
                </Text>
              </View>
            </ResponsiveCard>
          </View>

          <ResponsiveCard style={styles.reviewPanel}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Customer Feedback</Text>
              <Text style={styles.sectionMini}>reviews</Text>
            </View>

            <View style={styles.reviewSummaryBox}>
              <Text style={styles.reviewSummaryValue}>{averageRating} / 5</Text>
              <Text style={styles.reviewSummaryText}>
                Based on user reviews and early testing feedback
              </Text>
            </View>

            <View
              style={[
                styles.reviewGrid,
                { flexDirection: isDesktop ? "row" : "column" },
              ]}
            >
              {reviews.map((review) => (
                <View
                  key={review.id}
                  style={[styles.reviewCard, isDesktop && styles.reviewCardDesktop]}
                >
                  <Text style={styles.reviewStars}>
                    {renderStars(review.rating)}
                  </Text>
                  <Text style={styles.reviewText}>{review.text}</Text>
                  <Text style={styles.reviewName}>{review.name}</Text>
                  <Text style={styles.reviewSuburb}>{review.suburb}</Text>
                </View>
              ))}
            </View>
          </ResponsiveCard>

          <ResponsiveCard style={styles.footerPanel}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Support & Legal</Text>
              <Text style={styles.sectionMini}>company</Text>
            </View>

            <Text style={styles.footerText}>
              Neighbourhood Help Network is a community-oriented service concept
              focused on making local support faster, simpler, and more visible.
              For assignment demonstration purposes, payment and business details
              shown in the app are presented as part of the product prototype.
            </Text>

            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => router.back()}
              style={styles.backButton}
            >
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>
          </ResponsiveCard>
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F6F7FB",
  },

  scrollContent: {
    flexGrow: 1,
  },

  pageContent: {
    paddingTop: 0,
    paddingBottom: 32,
  },

  hero: {
    borderRadius: 34,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 18,
    marginBottom: 16,
    overflow: "hidden",
  },

  heroBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.20)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    marginBottom: 14,
  },

  heroBadgeText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },

  heroTitle: {
    color: "#FFFFFF",
    fontWeight: "900",
  },

  heroSubtitle: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
    color: "rgba(255,255,255,0.94)",
    maxWidth: 760,
  },

  heroStatsRow: {
    marginTop: 18,
    gap: 12,
  },

  heroStatBox: {
    flex: 1,
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
  },

  heroStatLavender: {
    backgroundColor: "rgba(235, 228, 255, 0.78)",
    borderColor: "rgba(255,255,255,0.20)",
  },

  heroStatBlue: {
    backgroundColor: "rgba(221, 242, 255, 0.82)",
    borderColor: "rgba(255,255,255,0.20)",
  },

  heroStatWarm: {
    backgroundColor: "rgba(255, 232, 214, 0.86)",
    borderColor: "rgba(255,255,255,0.20)",
  },

  heroStatValue: {
    color: "#1D2340",
    fontSize: 20,
    fontWeight: "900",
  },

  heroStatLabel: {
    color: "#5F6787",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 5,
  },

  topGrid: {
    gap: 14,
    marginBottom: 16,
  },

  formCard: {
    backgroundColor: "#FFFFFF",
  },

  formCardWide: {
    flex: 1.15,
  },

  formCardNarrow: {
    flex: 0.85,
  },

  companyCard: {
    backgroundColor: "#F8F5FF",
  },

  middleGrid: {
    gap: 14,
    marginBottom: 16,
  },

  middleWide: {
    flex: 1.1,
  },

  middleNarrow: {
    flex: 0.9,
  },

  aboutCard: {
    backgroundColor: "#FFFFFF",
  },

  mapCard: {
    backgroundColor: "#FFF9F2",
  },

  reviewPanel: {
    backgroundColor: "#FFFFFF",
    marginBottom: 16,
  },

  footerPanel: {
    backgroundColor: "#F8F5FF",
  },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
    gap: 12,
  },

  sectionTitle: {
    color: "#252847",
    fontSize: 20,
    fontWeight: "900",
    flexShrink: 1,
  },

  sectionMini: {
    color: "#8D92B3",
    fontSize: 12,
    textTransform: "uppercase",
    fontWeight: "700",
  },

  sectionText: {
    color: "#6D7290",
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 14,
  },

  input: {
    backgroundColor: "#F5F7FC",
    color: "#252847",
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E6EAF3",
  },

  textArea: {
    minHeight: 130,
  },

  primaryButton: {
    marginTop: 4,
    borderRadius: 16,
    overflow: "hidden",
  },

  primaryButtonInner: {
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: "center",
  },

  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 15,
  },

  infoRow: {
    marginBottom: 12,
  },

  infoLabel: {
    color: "#8D92B3",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 4,
    textTransform: "uppercase",
  },

  infoValue: {
    color: "#252847",
    fontSize: 15,
    fontWeight: "700",
  },

  quickActionsRow: {
    gap: 10,
    marginTop: 14,
  },

  secondaryButton: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D9DEEC",
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  secondaryButtonText: {
    color: "#3F4768",
    fontWeight: "800",
    fontSize: 14,
  },

  socialSection: {
    marginTop: 18,
  },

  socialTitle: {
    color: "#6A7191",
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    marginBottom: 10,
  },

  socialRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },

  socialButton: {
    backgroundColor: "#111827",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
  },

  socialText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },

  featureList: {
    gap: 8,
    marginTop: 4,
  },

  featureItem: {
    color: "#4D5475",
    fontSize: 14,
    fontWeight: "600",
  },

  mapPlaceholder: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#F1DFC8",
    padding: 20,
    alignItems: "center",
  },

  mapEmoji: {
    fontSize: 34,
    marginBottom: 10,
  },

  mapTitle: {
    color: "#252847",
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 8,
    textAlign: "center",
  },

  mapText: {
    color: "#6D7290",
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },

  reviewSummaryBox: {
    backgroundColor: "#F6F7FB",
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    alignItems: "center",
  },

  reviewSummaryValue: {
    color: "#6C63FF",
    fontSize: 30,
    fontWeight: "900",
  },

  reviewSummaryText: {
    color: "#6D7290",
    fontSize: 13,
    marginTop: 6,
    textAlign: "center",
  },

  reviewGrid: {
    gap: 12,
  },

  reviewCard: {
    backgroundColor: "#F8FAFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E3E8F2",
    padding: 16,
  },

  reviewCardDesktop: {
    flex: 1,
  },

  reviewStars: {
    color: "#F4B740",
    fontSize: 18,
    marginBottom: 10,
  },

  reviewText: {
    color: "#4F5677",
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 12,
  },

  reviewName: {
    color: "#252847",
    fontSize: 14,
    fontWeight: "800",
  },

  reviewSuburb: {
    color: "#8A90AE",
    fontSize: 12,
    marginTop: 4,
  },

  footerText: {
    color: "#6D7290",
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 16,
  },

  backButton: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D9DEEC",
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
  },

  backButtonText: {
    color: "#3F4768",
    fontWeight: "800",
    fontSize: 14,
  },
});