"""Addresses the app may email: manifest.json effectiveCapabilityBindings.emailRecipients, the list the
platform enforces."""
from app_config import CONFIG

ALLOWED = set(CONFIG["emailRecipients"])
