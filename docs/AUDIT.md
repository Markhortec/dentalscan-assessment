# DentalScan – Technical & UX Audit

**Auditor:** Hamza  
**Date:** April 2025  
**URL:** https://www.dentalscan.us/  
**Device:** Desktop (Chrome)

---

## What I Did
1. Visited dentalscan.us and clicked "Live Demo"
2. Filled personal info (Name, Phone, Email, Date of Birth)
3. Completed full 5-angle scan (Front, Left, Right, Upper, Lower)
4. Received AI results and clicked "Talk to a Dentist"
5. Waited 5+ minutes on "Finding Your Dentist" screen — 
   no dentist connected

---

## UX Observations

### What Works Well
- **Auto-capture is intuitive** — orange dashed circle detects
  face position automatically, no manual button needed
- **Step progress bar** (Step 1/5) gives clear sense of 
  completion — reduces user anxiety during scan
- **AI results are clear** — confidence percentages 
  (95% Tooth Discoloration, 84% Possible Mouth Ulcer) 
  feel trustworthy and actionable
- **"Talk to a Dentist" CTA** is well-placed after results —
  natural conversion funnel design

### What Could Be Smoother

**Problem 1 — "Finding Your Dentist" infinite loading**  
After clicking "Talk to a Dentist" and filling Virtual Visit 
form, the app showed "Finding Your Dentist — Connecting you 
with a licensed dentist in AZ" with a spinning clock icon.  
Waited 5+ minutes — no dentist ever connected.  
**Impact:** This is the most critical conversion point in the 
entire funnel. A failed connection here destroys user trust 
completely after they completed the full scan journey.  
**Fix needed:** Add a timeout (e.g., 3 minutes) with fallback 
options — "No dentist available right now, book for later" or 
"Send us a message instead."

**Problem 2 — Black camera screen on load**  
"Loading face detection..." appears for 3-4 seconds with no 
progress indicator — feels broken to non-technical users.

**Problem 3 — Not responsive on desktop**  
Scan viewport does not center on wide screens. Large empty 
white space on left/right sides wastes viewport real estate.

**Problem 4 — No lighting feedback**  
Poor lighting causes bad scan quality but app gives zero 
warning. Bright/dim environments silently produce bad images.

**Problem 5 — No per-angle retake option**  
If a captured angle is blurry, user cannot redo that specific 
angle. Must restart entire scan flow.

**Problem 6 — Wrong browser autofill**  
Name field accepted university name from autofill with no 
validation — data integrity risk for clinic records.

---

## Technical Observations

### Mobile Camera Stability Challenges
- **Auto-capture timing risk** — if user moves during capture 
  trigger, blurry image saves silently with no warning
- **ML model cold start** — face detection library loads 
  client-side causing 3-4s black screen on every session
- **getUserMedia on iOS Safari** — facingMode constraints 
  behave differently; may activate wrong camera on iPhones
- **No upload retry** — if network drops during 
  "Uploading images..." all 5 captures are lost permanently

### Technical Risks
1. **JWT token in URL** — `patient-scan?token=eyJ...` 
   exposed in address bar; leaks via browser history or 
   screenshots — serious HIPAA risk
2. **Telehealth matching timeout** — no visible timeout or 
   fallback logic on "Finding Your Dentist" screen; user 
   stuck indefinitely with no escape except browser back
3. **No image compression** — raw camera frames may be 
   2-4MB each; causes slow uploads on mobile networks
4. **No session persistence** — browser refresh during scan 
   loses all captured images with no recovery
5. **State-matching dependency** — system requires available 
   dentist in user's selected state; no queue or async 
   booking fallback when none available

---

## Recommendations
1. **Add connection timeout** on "Finding Your Dentist" — 
   show fallback booking/messaging option after 2-3 minutes
2. **Show skeleton loader** during face detection init phase
3. **Add brightness warning** using pixel luminance analysis 
   on live video stream before capture
4. **Compress images client-side** before upload 
   (target: under 200KB per image using canvas API)
5. **Add per-angle retake** button on review screen
6. **Move token to httpOnly cookie** — remove JWT from URL 
   to prevent HIPAA-related data exposure
7. **Fix desktop layout** — centered max-width container 
   for scan viewport on large screens