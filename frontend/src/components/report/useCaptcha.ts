import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { getCaptcha, type CaptchaChallenge } from "../../api/bugReport";

/**
 * The calculation anonymous senders answer. A new one is loaded each time it becomes
 * needed, and each time `context` changes while it is.
 */
export function useCaptcha(
  needed: boolean,
  onLoadError: (message: string) => void,
  context?: unknown,
) {
  const { t } = useTranslation();
  const [challenge, setChallenge] = useState<CaptchaChallenge | null>(null);
  const [answer, setAnswer] = useState("");

  const reload = useCallback(() => {
    setChallenge(null);
    setAnswer("");
    getCaptcha()
      .then(setChallenge)
      .catch(() =>
        onLoadError(
          t("bug_report.captcha_load_error", "Could not load CAPTCHA. Please try again."),
        ),
      );
  }, [t, onLoadError]);

  useEffect(() => {
    if (needed) reload();
    // A language change must not replace a calculation being answered.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needed, context]);

  return { challenge, answer, setAnswer, reload };
}
