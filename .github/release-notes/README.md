# Notas de Release (`.github/release-notes/`)

Sigue la misma convención de `IdleEcosystem`:

- **Release oficial:** crea `.github/release-notes/vX.Y.Z.md` en `main` cuya primera línea sea `# vX.Y.Z - Título`. Al hacer push a `main`, `android-release.yml` compila, firma, verifica el SHA-256 y publica `Carioca-vX.Y.Z.apk`.
- **Pre-release (preview):** crea `.github/release-notes/vX.Y.Z-beta.1.md` (o `alpha.1`) para publicar un APK `preview` instalable en paralelo.
