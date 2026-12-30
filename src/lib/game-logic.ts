import { getSilhouetteZoom as getGeometrySilhouetteZoom } from "./silhouette-geometry.ts";
import type { FieldFeedback, PokemonEntry } from "@/types/pokemon";

const sameSet = (left: string[], right: string[]) => left.length === right.length && left.every((item) => right.includes(item));
const intersects = (left: string[], right: string[]) => left.some((item) => right.includes(item));

export function compareClassic(guess: PokemonEntry, target: PokemonEntry, partialTypes = true): FieldFeedback[] {
  const targetTypes = [target.type1, target.type2].filter((value): value is string => Boolean(value));
  const compareTypeSlot = (label: string, value: string | null, targetValue: string | null): FieldFeedback => {
    const normalizedValue = value ?? null;
    const exact = normalizedValue === targetValue;
    const swappedMatch = Boolean(normalizedValue && targetTypes.includes(normalizedValue));
    return {
      label,
      value: normalizedValue ?? (label === "TYPE 2" ? "none" : "—"),
      state: exact ? "correct" : partialTypes && swappedMatch ? "partial" : "wrong",
    };
  };
  const colorsSame = sameSet([...new Set(guess.colors)].sort(), [...new Set(target.colors)].sort());
  const colorsState = colorsSame ? "correct" : intersects(guess.colors, target.colors) ? "partial" : "wrong";
  const compareNumber = (label: string, guessValue: number, targetValue: number, suffix = ""): FieldFeedback => ({
    label,
    value: `${guessValue}${suffix}`,
    state: guessValue === targetValue ? "correct" : "wrong",
    ...(guessValue === targetValue ? {} : { direction: targetValue > guessValue ? "up" : "down" }),
  });

  return [
    compareTypeSlot("TYPE 1", guess.type1, target.type1),
    compareTypeSlot("TYPE 2", guess.type2, target.type2),
    { label: "HABITAT", value: guess.habitat, state: guess.habitat === target.habitat ? "correct" : "wrong" },
    { label: "COLORS", value: guess.colors.join(", "), state: colorsState },
    compareNumber("STAGE", guess.evolutionStage, target.evolutionStage),
    compareNumber("HEIGHT", guess.heightM, target.heightM, " m"),
    compareNumber("WEIGHT", guess.weightKg, target.weightKg, " kg"),
    compareNumber("GENERATION", guess.generation, target.generation),
  ];
}

/** Uses the same reveal curve as the server-side silhouette renderer. */
export function getSilhouetteZoom(incorrectAttempts: number): number {
  return getGeometrySilhouetteZoom(incorrectAttempts);
}
