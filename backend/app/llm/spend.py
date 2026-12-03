"""
Spend estimate for scripts that call the Anthropic provider.

Adds up the token counts the provider logs for every call. List prices per
million tokens (input, cache read, output) are Opus 5.5's; light-model calls
are counted at this rate too, so the estimate is conservative.
"""
import logging

PRICE_IN, PRICE_CACHED, PRICE_OUT = 4.0, 0.20, 20.0


class SpendMeter(logging.Handler):
    """Adds up the token counts the Anthropic provider logs for every call."""

    def __init__(self):
        super().__init__(level=logging.INFO)
        self.calls = self.prompt = self.cached = self.output = 0

    def emit(self, record):
        if record.msg.startswith("Anthropic response") and len(record.args or ()) == 3:
            prompt, cached, output = record.args
            self.calls += 1
            self.prompt += prompt
            self.cached += cached
            self.output += output

    @property
    def usd(self) -> float:
        return ((self.prompt - self.cached) * PRICE_IN + self.cached * PRICE_CACHED + self.output * PRICE_OUT) / 1e6


SPEND = SpendMeter()
_provider_log = logging.getLogger("app.llm.anthropic_provider")
_provider_log.setLevel(logging.INFO)
_provider_log.addHandler(SPEND)
_provider_log.propagate = False
