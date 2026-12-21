import { createContext, useContext } from 'react';
import type { Course } from '../content/course.ts';
import type { Character } from '../content/schema.ts';

const CourseContext = createContext<Course | null>(null);

export const CourseProvider = CourseContext.Provider;

export function useCourse(): Course {
  const course = useContext(CourseContext);
  if (!course) throw new Error('useCourse outside CourseProvider');
  return course;
}

const UNKNOWN: Character = { id: 'unknown', name: '', gender: 'f', color: 'teal' };

export function useCharacter(id: string | undefined): Character {
  const course = useCourse();
  return (id && course.characters[id]) || UNKNOWN;
}
