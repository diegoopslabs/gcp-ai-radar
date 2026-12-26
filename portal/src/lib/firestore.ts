import { Firestore } from "@google-cloud/firestore";
import { SAMPLE_RADAR_CARDS } from "@/data/sample-cards";
import type { PocStatus, RadarCard } from "@/types/radar";

let firestoreClient: Firestore | null = null;

function isFirestoreConfigured(): boolean {
  return (
    process.env.FIRESTORE_ENABLED === "true" &&
    Boolean(process.env.GOOGLE_CLOUD_PROJECT)
  );
}

function getFirestore(): Firestore {
  if (!firestoreClient) {
    firestoreClient = new Firestore({
      projectId: process.env.GOOGLE_CLOUD_PROJECT,
    });
  }
  return firestoreClient;
}

function getCollectionName(): string {
  return process.env.FIRESTORE_COLLECTION ?? "radar_cards";
}

export async function listRadarCards(): Promise<RadarCard[]> {
  if (!isFirestoreConfigured()) {
    return SAMPLE_RADAR_CARDS;
  }

  try {
    const snapshot = await getFirestore()
      .collection(getCollectionName())
      .orderBy("publishedAt", "desc")
      .limit(50)
      .get();

    if (snapshot.empty) {
      return SAMPLE_RADAR_CARDS;
    }

    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...(doc.data() as Omit<RadarCard, "id">),
    }));
  } catch (error) {
    console.warn("Firestore unavailable; falling back to sample cards:", error);
    return SAMPLE_RADAR_CARDS;
  }
}

export async function getRadarCardById(id: string): Promise<RadarCard | null> {
  const cards = await listRadarCards();
  return cards.find((card) => card.id === id) ?? null;
}

export async function updateCardDeploymentStatus(
  cardId: string,
  status: PocStatus,
  deployedRepoUrl: string,
): Promise<void> {
  if (!isFirestoreConfigured()) {
    return;
  }

  await getFirestore()
    .collection(getCollectionName())
    .doc(cardId)
    .set(
      {
        status,
        deployedRepoUrl,
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
}
