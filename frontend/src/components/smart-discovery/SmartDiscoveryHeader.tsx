import { Alert, Box, Button } from "@mui/material";
import { useTranslation } from "react-i18next";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh";
import { PageHeader } from "../ui";

interface SmartDiscoveryHeaderProps {
  title: string;
  description: string;
  onBack: () => void;
}

export function SmartDiscoveryHeader({
  title,
  description,
  onBack,
}: SmartDiscoveryHeaderProps) {
  const { t } = useTranslation();
  return (
    <Box>
      <PageHeader
        title={title}
        actions={
          <Button startIcon={<ArrowBackIcon />} onClick={onBack} variant="outlined" size="small">
            {t("common.back", "Back")}
          </Button>
        }
      />
      <Alert severity="info" icon={<AutoFixHighIcon />}>
        {description}
      </Alert>
    </Box>
  );
}
