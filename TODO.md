# TODO - Vuka Pay Android Productionization

## Step 1: Capacitor production config
- [ ] Update `capacitor.config.ts` for production (remove dev server.url; keep webDir)
- [ ] Set Android splash/icon configuration in Capacitor config

## Step 2: Environment variables for production API
- [ ] Ensure `src/services/api.js` reads `import.meta.env.VITE_API_BASE_URL`
- [ ] Add `.env.production.example` documenting required vars

## Step 3: Responsive/mobile optimization
- [ ] Fix viewport meta (if needed) and add safe-area/overflow handling
- [ ] Verify admin route + login/register flows on small screens

## Step 4: Android release build setup
- [ ] Add `android` build scripts to `package.json` (sync/build)
- [ ] Add Gradle signing instructions (keystore via `android/key.properties`)
- [ ] Ensure release build uses proper keystore and enables shrinkResources/Proguard

## Step 5: Build artifacts generation
- [ ] Generate Android platform via `npx cap sync android`
- [ ] Generate Debug APK
- [ ] Generate Release APK
- [ ] Generate Signed AAB

## Step 6: Release checklist
- [ ] Final Play Console checklist (versionCode, signing, permissions, privacy)

