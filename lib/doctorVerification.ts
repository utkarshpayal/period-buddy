import type { Doctor } from "./api";

/** The NMC's public register, where anyone can look a doctor up. */
export const NMC_REGISTER_URL = "https://nmc.org.in/information-desk/indian-medical-register";

export type VerificationFacts = {
  /** Who checked it. Never says NMC for a check Nura's team did by hand. */
  source: string;
  rows: { label: string; value: string }[];
};

/** What to show for a verified doctor, or null: no badge without a real check. */
export function verificationFacts(doctor: Pick<Doctor, "verification">): VerificationFacts | null {
  const v = doctor.verification;
  if (v?.status !== "verified" || !v.registrationNumber) return null;
  const checked = v.verifiedAt ? new Date(v.verifiedAt) : null;
  return {
    source: v.source === "nmc_register" ? "Matched with the National Medical Commission register" : "Checked by the Nura team",
    rows: [
      { label: "Registration no.", value: v.registrationNumber },
      { label: "Medical council", value: v.councilName ?? "" },
      { label: "Registered since", value: v.registrationYear ? String(v.registrationYear) : "" },
      { label: "Qualifications", value: (v.qualifications ?? []).join(", ") },
      {
        label: "Checked on",
        value:
          checked && !Number.isNaN(checked.getTime())
            ? checked.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
            : "",
      },
    ].filter((row) => row.value),
  };
}
