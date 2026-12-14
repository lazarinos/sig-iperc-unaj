/**
 * Mapeadores puros de Estructura Organizacional (DRY / SoC).
 * Evita duplicar bucles anidados Campus -> Facultad -> Escuela -> Ambiente en vistas.
 */

export interface FlatEnvironmentOption {
  id: string;
  code: string;
  name: string;
  schoolName: string;
  facultyCode: string;
  campusName: string;
}

interface RawCampusTree {
  name?: string;
  faculties?: Array<{
    code: string;
    schools?: Array<{
      name: string;
      environments?: Array<{
        id: string;
        code: string;
        name: string;
      }>;
    }>;
  }>;
}

export function flattenEnvironments(
  campuses?: RawCampusTree[] | null
): FlatEnvironmentOption[] {
  if (!Array.isArray(campuses)) return [];
  const result: FlatEnvironmentOption[] = [];
  for (const campus of campuses) {
    for (const faculty of campus.faculties ?? []) {
      for (const school of faculty.schools ?? []) {
        for (const env of school.environments ?? []) {
          result.push({
            id: env.id,
            code: env.code,
            name: env.name,
            schoolName: school.name,
            facultyCode: faculty.code,
            campusName: campus.name ?? "",
          });
        }
      }
    }
  }
  return result;
}
