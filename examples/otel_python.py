"""Zero-SDK path: any OpenTelemetry app can report to AgentScope over OTLP/HTTP.

    pip install opentelemetry-sdk opentelemetry-exporter-otlp-proto-http
    AGENTSCOPE_API_KEY=asc_... python examples/otel_python.py

Spans that follow the GenAI semantic conventions (gen_ai.*) are recognised as LLM and tool calls.
"""
import os

from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor

endpoint = os.getenv("AGENTSCOPE_ENDPOINT", "http://localhost:8000")
provider = TracerProvider(resource=Resource.create({"service.name": "otel-demo-agent"}))
provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter(
    endpoint=f"{endpoint}/v1/otlp/traces",
    headers={"Authorization": f"Bearer {os.environ['AGENTSCOPE_API_KEY']}"},
)))
trace.set_tracer_provider(provider)
tracer = trace.get_tracer("demo")

with tracer.start_as_current_span("research-agent") as root:
    root.set_attribute("agentscope.prompt_version", "otel-v1")
    with tracer.start_as_current_span("chat gpt-4o") as llm:
        llm.set_attribute("gen_ai.operation.name", "chat")
        llm.set_attribute("gen_ai.request.model", "gpt-4o")
        llm.set_attribute("gen_ai.usage.input_tokens", 420)
        llm.set_attribute("gen_ai.usage.output_tokens", 64)
    with tracer.start_as_current_span("web_search") as tool:
        tool.set_attribute("gen_ai.operation.name", "execute_tool")
        tool.set_attribute("gen_ai.tool.name", "web_search")

provider.shutdown()  # flushes the batch processor
print("Exported over OTLP.")
