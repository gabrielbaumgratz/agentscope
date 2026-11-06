"""A tiny agent that gets stuck in a loop: run it, then open the trace in the dashboard.

    AGENTSCOPE_API_KEY=asc_... python examples/python_agent.py

No LLM account needed: `fake_llm` stands in for a model call. Swap it for your client and wrap it
with `agentscope.instrument_openai(client)` to record real calls.
"""
import os
import random
import time

import agentscope

agentscope.init(
    api_key=os.environ["AGENTSCOPE_API_KEY"],
    endpoint=os.getenv("AGENTSCOPE_ENDPOINT", "http://localhost:8000"),
    environment="example",
    prompt_version="v1",
)


@agentscope.tool()
def search_orders(query: str) -> list:
    time.sleep(0.05)
    return []  # never finds anything -> the agent keeps retrying


def fake_llm(messages: list, model: str = "gpt-4o-mini") -> str:
    with agentscope.span("llm.chat", "llm", input={"messages": messages}, model=model) as s:
        time.sleep(random.uniform(0.05, 0.15))
        text = "I will search again." if len(messages) < 12 else "Sorry, I could not find your order."
        s.set_output(text).set_usage(input_tokens=60 * len(messages), output_tokens=12)
        return text


@agentscope.observe(name="support-agent", tags=["example"])
def support_agent(question: str) -> str:
    messages = [
        {"role": "system", "content": "You are a support agent."},
        {"role": "user", "content": question},
    ]
    for _ in range(5):
        fake_llm(messages)
        if search_orders(query=question):  # always empty: this is the bug AgentScope will flag
            return "Found it!"
        messages.append({"role": "tool", "content": "[]"})
    return fake_llm(messages)


if __name__ == "__main__":
    print(support_agent("Where is my order #4821?"))
    agentscope.flush()
    print("Sent. Open the Traces page: expect a 'Tool loop' issue on this run.")
