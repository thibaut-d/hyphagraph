import { Navigate, useParams } from "react-router-dom";

/** Old per-role "property" URLs (/entities/:id/properties/...) now open the entity page,
 * where the entity's claims are listed. */
export function LegacyPropertyRedirect() {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={id ? `/entities/${id}` : "/entities"} replace />;
}
