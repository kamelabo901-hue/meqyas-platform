import { Lesson, Question, SubjectId } from "@/types/platform";
import { SUBJECTS_META } from "./subjectsMeta";
import { PHYSICS_LESSONS, PHYSICS_QUESTIONS } from "./physicsSeed";
import {
  PHYSICS_LESSONS_PART2,
  PHYSICS_QUESTIONS_PART2,
} from "./physicsSeedPart2";
import { CHEMISTRY_LESSONS, CHEMISTRY_QUESTIONS } from "./chemistrySeed";
import {
  CHEMISTRY_LESSONS_PART2,
  CHEMISTRY_QUESTIONS_PART2,
} from "./chemistrySeedPart2";
import { ARABIC_LESSONS, ARABIC_QUESTIONS } from "./arabicSeed";
import {
  ARABIC_LESSONS_PART2,
  ARABIC_QUESTIONS_PART2,
} from "./arabicSeedPart2";
import { ENGLISH_LESSONS, ENGLISH_QUESTIONS } from "./englishSeed";
import { BIOLOGY_LESSONS, BIOLOGY_QUESTIONS } from "./biologySeed";
import { MATH_LESSONS, MATH_QUESTIONS } from "./mathSeed";
import { PHYSICS_MINISTRY_QUESTIONS } from "./physicsMinistryPack";
import { CHEMISTRY_MINISTRY_QUESTIONS } from "./chemistryMinistryPack";
import { BIOLOGY_MINISTRY_QUESTIONS } from "./biologyMinistryPack";
import { BIOLOGY_MINISTRY_QUESTIONS_PART2 } from "./biologyMinistryPack2";
import { MATH_MINISTRY_QUESTIONS } from "./mathMinistryPack";
import { MATH_MINISTRY_QUESTIONS_PART2 } from "./mathMinistryPack2";
import { ARABIC_MINISTRY_QUESTIONS } from "./arabicMinistryPack";
import { ARABIC_MINISTRY_QUESTIONS_PART2 } from "./arabicMinistryPack2";
import { ENGLISH_MINISTRY_QUESTIONS } from "./englishMinistryPack";
import { ENGLISH_MINISTRY_QUESTIONS_PART2 } from "./englishMinistryPack2";
import { PHYSICS_EXPANSION_QUESTIONS } from "./physicsExpansionPack";
import { PHYSICS_EXPANSION_QUESTIONS_PART2 } from "./physicsExpansionPack2";
import { CHEMISTRY_EXPANSION_QUESTIONS } from "./chemistryExpansionPack";
import { CHEMISTRY_EXPANSION_QUESTIONS_PART2 } from "./chemistryExpansionPack2";

export const BASE_LESSONS: Lesson[] = [
  ...PHYSICS_LESSONS,
  ...PHYSICS_LESSONS_PART2,
  ...CHEMISTRY_LESSONS,
  ...CHEMISTRY_LESSONS_PART2,
  ...ARABIC_LESSONS,
  ...ARABIC_LESSONS_PART2,
  ...ENGLISH_LESSONS,
  ...BIOLOGY_LESSONS,
  ...MATH_LESSONS,
];

export const BASE_QUESTIONS: Question[] = [
  ...PHYSICS_QUESTIONS,
  ...PHYSICS_QUESTIONS_PART2,
  ...PHYSICS_MINISTRY_QUESTIONS,
  ...PHYSICS_EXPANSION_QUESTIONS,
  ...PHYSICS_EXPANSION_QUESTIONS_PART2,
  ...CHEMISTRY_QUESTIONS,
  ...CHEMISTRY_QUESTIONS_PART2,
  ...CHEMISTRY_MINISTRY_QUESTIONS,
  ...CHEMISTRY_EXPANSION_QUESTIONS,
  ...CHEMISTRY_EXPANSION_QUESTIONS_PART2,
  ...ARABIC_QUESTIONS,
  ...ARABIC_QUESTIONS_PART2,
  ...ARABIC_MINISTRY_QUESTIONS,
  ...ARABIC_MINISTRY_QUESTIONS_PART2,
  ...ENGLISH_QUESTIONS,
  ...ENGLISH_MINISTRY_QUESTIONS,
  ...ENGLISH_MINISTRY_QUESTIONS_PART2,
  ...BIOLOGY_QUESTIONS,
  ...BIOLOGY_MINISTRY_QUESTIONS,
  ...BIOLOGY_MINISTRY_QUESTIONS_PART2,
  ...MATH_QUESTIONS,
  ...MATH_MINISTRY_QUESTIONS,
  ...MATH_MINISTRY_QUESTIONS_PART2,
];

export function getSubjectMeta(subjectId: SubjectId) {
  return SUBJECTS_META.find((s) => s.id === subjectId);
}
