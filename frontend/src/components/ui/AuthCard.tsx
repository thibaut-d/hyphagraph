import type { ReactNode } from "react";
import { Box, Card, Stack, TextField, Typography } from "@mui/material";
import type { TextFieldProps } from "@mui/material";

interface AuthCardProps {
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  /** Links under the card (back to login, resend...). */
  footer?: ReactNode;
}

/**
 * Centred card for authentication pages (Horizon UI "Sign In": large navy
 * title, grey subtitle, full-width fields and button).
 */
export function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <Box sx={{ maxWidth: 460, mx: "auto", mt: { xs: 2, md: 6 } }}>
      <Card sx={{ p: { xs: 3, sm: 5 } }}>
        <Stack spacing={3}>
          <Box>
            <Typography variant="h3" component="h1" sx={{ fontSize: { xs: "1.75rem", sm: "2.125rem" } }}>
              {title}
            </Typography>
            {subtitle && (
              <Typography variant="body1" color="text.secondary" sx={{ mt: 1 }}>
                {subtitle}
              </Typography>
            )}
          </Box>
          {children}
        </Stack>
      </Card>
      {footer && (
        <Box sx={{ mt: 2, textAlign: "center", typography: "body2" }}>
          {footer}
        </Box>
      )}
    </Box>
  );
}

type LabelledFieldProps = Omit<TextFieldProps, "label" | "id"> & {
  id: string;
  label: ReactNode;
};

/**
 * Text field with its label above it (one visible copy of the label text,
 * linked to the input), as in the Horizon UI sign-in form.
 */
export function LabelledField({ id, label, ...fieldProps }: LabelledFieldProps) {
  return (
    <Box>
      <Typography
        component="label"
        htmlFor={id}
        variant="body2"
        fontWeight={700}
        sx={{ display: "block", mb: 1, color: "text.primary" }}
      >
        {label}
      </Typography>
      <TextField id={id} fullWidth {...fieldProps} />
    </Box>
  );
}
