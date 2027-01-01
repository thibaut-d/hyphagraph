import { useTranslation } from "react-i18next";
import { Alert, AlertTitle, Link } from "@mui/material";

import type { PublicationNotice } from "../../types/source";

/** A retraction or withdrawal, said before the results are read. */
export function PublicationNoticeAlert({ notice }: { notice?: PublicationNotice | null }) {
  const { t } = useTranslation();
  if (!notice) return null;
  return (
    <Alert severity="error" role="note">
      <AlertTitle>{t(`publication_notice.${notice.status}`)}</AlertTitle>
      {t(`publication_notice.${notice.status}_detail`)}
      {notice.pmid && (
        <>
          {" "}
          <Link href={`https://pubmed.ncbi.nlm.nih.gov/${notice.pmid}/`} target="_blank" rel="noopener noreferrer" color="inherit">
            {t("publication_notice.read")}
          </Link>
        </>
      )}
    </Alert>
  );
}
