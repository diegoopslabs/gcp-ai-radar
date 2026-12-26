"""Configuration settings for the GCP AI Radar ADK agents."""

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_FEED_URLS: tuple[str, ...] = (
    "https://cloudblog.withgoogle.com/products/ai-machine-learning/rss/",
    "https://developers.googleblog.com/feeds/posts/default",
    "https://github.com/google/adk-python/releases.atom",
)


class RadarAgentSettings(BaseSettings):
    """Runtime settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    google_cloud_project: str = Field(
        default="your-gcp-project-id",
        alias="GOOGLE_CLOUD_PROJECT",
    )
    google_cloud_location: str = Field(
        default="us-central1",
        alias="GOOGLE_CLOUD_LOCATION",
    )
    scout_model: str = Field(
        default="gemini-2.5-flash",
        alias="SCOUT_MODEL",
        description="Fast/cost-efficient Gemini model tier for feed ingestion and triage.",
    )
    architect_model: str = Field(
        default="gemini-2.5-pro",
        alias="ARCHITECT_MODEL",
        description="Reasoning Gemini model tier for pattern synthesis and Mermaid generation.",
    )
    firestore_collection: str = Field(
        default="radar_cards",
        alias="FIRESTORE_COLLECTION",
    )
    dry_run: bool = Field(
        default=True,
        alias="DRY_RUN",
    )
    feed_urls: tuple[str, ...] = DEFAULT_FEED_URLS


settings = RadarAgentSettings()
