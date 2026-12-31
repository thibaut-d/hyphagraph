import { useLocation, useNavigate } from "react-router-dom";

/** Match the entity tabs when a button moves between views of the same concept. */
export function useEntityNavigation() {
  const navigate = useNavigate();
  const researchTopic = useLocation().state?.researchTopic;
  return (path: string) =>
    typeof researchTopic === "string"
      ? navigate(path, { state: { researchTopic } })
      : navigate(path);
}
