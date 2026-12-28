import { useState, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  TextField,
  Autocomplete,
  type AutocompleteInputChangeReason,
  Box,
  Typography,
  Chip,
  InputAdornment,
  CircularProgress,
  Paper,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import { getSuggestions, SearchSuggestion, suggestionQueryState } from "../api/search";
import { useDebounce } from "../hooks/useDebounce";

/**
 * GlobalSearch component for the main navigation header.
 *
 * Provides autocomplete search with suggestions from entities, sources, and relations.
 * Uses debounced input to avoid excessive API calls.
 */
export function GlobalSearch() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  // Debounce input to reduce API calls
  const debouncedQuery = useDebounce(inputValue, 300);
  const activeQuery =
    inputValue === debouncedQuery && suggestionQueryState(inputValue) === "eligible"
      ? inputValue
      : "";

  // Fetch suggestions when debounced query changes
  useEffect(() => {
    if (!activeQuery) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const fetchSuggestions = async () => {
      setLoading(true);
      try {
        const response = await getSuggestions(activeQuery, undefined, 10, controller.signal);
        if (!controller.signal.aborted) {
          setSuggestions(response.suggestions);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Failed to fetch suggestions:", error);
          setSuggestions([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchSuggestions();
    return () => controller.abort();
  }, [activeQuery]);

  const handleSelect = useCallback(
    (_event: React.SyntheticEvent, value: string | SearchSuggestion | null) => {
      if (value && typeof value !== "string") {
        // Navigate to detail page based on type
        if (value.type === "entity") {
          navigate(`/entities/${value.id}`);
        } else if (value.type === "source") {
          navigate(`/sources/${value.id}`);
        } else if (value.type === "relation") {
          navigate(`/relations/${value.id}`);
        }
        // Clear input after selection
        setInputValue("");
        setOpen(false);
      }
    },
    [navigate],
  );

  const handleInputChange = useCallback(
    (
      _event: React.SyntheticEvent,
      newValue: string,
      reason: AutocompleteInputChangeReason,
    ) => {
      if (reason === "input") {
        setInputValue(newValue);
        setOpen(true);
      } else if (reason === "clear") {
        setInputValue("");
        setSuggestions([]);
        setOpen(false);
      }
    },
    [],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      // If user presses Enter without selecting a suggestion, go to search page.
      // Guard with defaultPrevented: MUI Autocomplete calls preventDefault() when
      // it handles Enter to confirm a highlighted option, so we skip navigation
      // in that case to avoid double-firing alongside the onChange handler.
      if (event.key === "Enter" && !event.defaultPrevented && inputValue.trim()) {
        const searchQuery = inputValue.trim();
        setInputValue("");
        setOpen(false);
        navigate(`/search?q=${encodeURIComponent(searchQuery)}`);
      }
    },
    [inputValue, navigate],
  );

  return (
    <Autocomplete
      freeSolo
      open={open && !!activeQuery && suggestions.length > 0}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      options={suggestions}
      inputValue={inputValue}
      onInputChange={handleInputChange}
      onChange={handleSelect}
      getOptionLabel={(option) =>
        typeof option === "string" ? option : option.label
      }
      filterOptions={(x) => x} // Don't filter - backend does that
      loading={loading}
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder={t("global_search.placeholder", "Entities, publications, evidence...")}
          size="small"
          onKeyDown={handleKeyDown}
          inputProps={{
            ...params.inputProps,
            "aria-label": t("global_search.aria_label", "Search the knowledge base"),
          }}
          InputProps={{
            ...params.InputProps,
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
            endAdornment: (
              <>
                {loading ? (
                  <CircularProgress color="inherit" size={20} />
                ) : null}
                {params.InputProps.endAdornment}
              </>
            ),
          }}
          helperText={inputValue.length >= 3 ? t("global_search.press_enter", "Press Enter to search all results") : undefined}
          FormHelperTextProps={{
            sx: { position: "absolute", top: "100%", left: 12, mt: 0.5, whiteSpace: "nowrap" },
          }}
          sx={{
            position: "relative",
            width: { xs: "100%", md: 260, xl: 320 },
            "& .MuiOutlinedInput-root": {
              borderRadius: 49,
              backgroundColor: "background.default",
              fontSize: "0.875rem",
              "& fieldset": { borderColor: "transparent" },
              "&:hover fieldset": { borderColor: "divider" },
              "&.Mui-focused fieldset": { borderColor: "primary.main" },
            },
          }}
        />
      )}
      renderOption={(props, option) => (
        <Box component="li" {...props} key={option.id}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flex: 1 }}>
            <Chip
              label={
                option.type === "entity"
                  ? t("search.kind_entity", "Entity")
                  : option.type === "source"
                    ? t("search.kind_source", "Publication")
                    : t("search.kind_relation", "Evidence relation")
              }
              size="small"
              color={option.type === "entity" ? "primary" : option.type === "source" ? "secondary" : "warning"}
              sx={{ minWidth: 72 }}
            />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" noWrap>
                {option.label}
              </Typography>
              {option.secondary && (
                <Typography variant="caption" color="text.secondary" noWrap>
                  {option.secondary}
                </Typography>
              )}
            </Box>
          </Box>
        </Box>
      )}
      PaperComponent={(props) => (
        <Paper {...props} elevation={8} sx={{ mt: 1 }} />
      )}
    />
  );
}
