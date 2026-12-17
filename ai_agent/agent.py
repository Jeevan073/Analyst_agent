
from ai_agent.contracts import (
    AgentRequest,
    AgentResponse,
    Intent,
)

from ai_agent.planner import create_analysis_plan
from ai_agent.analytics_client import (
    execute_analytics_request,
    fetch_dataset_profile,
)

from ai_agent.conversation_memory import (
    ConversationMemory,
    ConversationTurn,
)
from rag.retrieval_pipeline import RetrievalPipeline
from rag.answer_generator import generate_rag_answer

# --------------------------------------------------
# 0. CONVERSATION MEMORY
# --------------------------------------------------

# Shared conversation memory for the running agent
conversation_memory = ConversationMemory()


def _save_conversation_turn(
    request: AgentRequest,
    plan,
    answer: str,
    status: str,
) -> None:
    """Save an interaction when a session ID is available."""

    if not request.session_id:
        return

    conversation_memory.add_turn(
        session_id=request.session_id,
        dataset_id=request.dataset_id,
        turn=ConversationTurn(
            question=request.question,
            plan=plan,
            answer=answer,
            status=status,
        ),
    )
def execute_rag_request(
    question: str,
    domain: str,
) -> dict:
    """Retrieve domain knowledge and generate a grounded answer."""

    rag_domain = get_rag_domain(domain)

    if rag_domain is None:
        return {
            "answer": (
                f"No knowledge base is configured for '{domain}'."
            ),
            "source_ids": [],
        }

    pipeline = RetrievalPipeline(domain=rag_domain)

    chunks = pipeline.retrieve(
        question,
        n_results=3,
    )

    return generate_rag_answer(question, chunks)
# --------------------------------------------------
# RAG DOMAIN MAPPING
# --------------------------------------------------

RAG_DOMAIN_MAP = {
    "sales": "business_sales",
    "medical": "healthcare",
    "enterprise": "enterprise",
    "education": "education",
    "hr_workforce": "hr_workforce",
    "real_estate": "real_estate",
}


def get_rag_domain(domain) -> str | None:
    """Map Agent dataset domains to RAG collections."""

    domain_value = getattr(domain, "value", domain)
    return RAG_DOMAIN_MAP.get(str(domain_value).lower())

# --------------------------------------------------
# 1. ANSWER GENERATION
# --------------------------------------------------

def _format_value(value):
    """Format numbers cleanly without unnecessary decimal places."""

    if isinstance(value, bool):
        return str(value)

    if isinstance(value, int):
        return f"{value:,}"

    if isinstance(value, float):
        if value.is_integer():
            return f"{int(value):,}"
        return f"{value:,.2f}"

    return str(value)


def generate_answer(plan, results: dict) -> str:
    """Generate a natural-language answer using backend results."""

    operation = plan.operation.value
    column = plan.column
    group_by = plan.group_by

    # GROUPED RESULTS
    grouped_results = results.get("results")

    if isinstance(grouped_results, list):

        if not grouped_results:
            return "No grouped results were returned."

        valid_rows = [
            row for row in grouped_results
            if isinstance(row, dict)
        ]

        if not valid_rows:
            return "Analytics completed successfully."

        operation_name = {
            "sum": "total",
            "mean": "average",
            "median": "median",
            "max": "maximum",
            "min": "minimum",
            "count": "count",
            "distinct_count": "distinct count",
        }.get(operation, operation)

        answer = (
            f"{operation_name.title()} {column} by {group_by}:\n"
        )

        display_limit = 10

        for row in valid_rows[:display_limit]:
            category = row.get(group_by, "Unknown")
            value = row.get("result")

            answer += (
                f"- {category}: {_format_value(value)}\n"
            )

        remaining = len(valid_rows) - display_limit

        if remaining > 0:
            answer += (
                f"\n...and {remaining} more groups "
                f"(total: {len(valid_rows)})."
            )

        numeric_rows = [
            row for row in valid_rows
            if isinstance(row.get("result"), (int, float))
            and not isinstance(row.get("result"), bool)
        ]

        if len(numeric_rows) > 1:

            if plan.ascending:
                extreme_row = min(
                    numeric_rows,
                    key=lambda row: row["result"],
                )
                label = "lowest"
            else:
                extreme_row = max(
                    numeric_rows,
                    key=lambda row: row["result"],
                )
                label = "highest"

            answer += (
                f"\n\nThe {label} result is "
                f"{extreme_row.get(group_by, 'Unknown')} "
                f"at {_format_value(extreme_row['result'])}."
            )

        return answer.strip()

    # SINGLE AGGREGATION RESULT

    value = results.get("result")

    if value is None:
        return "The backend returned no numeric result."

    formatted_value = _format_value(value)

    descriptions = {
        "sum": f"The total {column} is {formatted_value}.",
        "mean": f"The average {column} is {formatted_value}.",
        "median": f"The median {column} is {formatted_value}.",
        "max": f"The maximum {column} is {formatted_value}.",
        "min": f"The minimum {column} is {formatted_value}.",
        "count": f"The count of {column} is {formatted_value}.",
        "count_rows": f"The total number of rows is {formatted_value}.",
        "distinct_count": (
            f"The number of distinct values in {column} "
            f"is {formatted_value}."
        ),
    }

    return descriptions.get(
        operation,
        f"Analytics completed. Result: {formatted_value}.",
    )

def generate_profile_answer(profile, question: str | None = None) -> str:
    """Answer targeted data-quality questions or provide a full overview."""

    data = profile.profile_data or {}
    question_text = (question or "").lower()
    duplicate_rows = data.get("duplicate_rows")
    columns = data.get("columns", [])

    if any(term in question_text for term in ("duplicate", "duplicated")):
        if duplicate_rows is not None:
            count = _format_value(duplicate_rows)
            if duplicate_rows == 0:
                return "There are no duplicate rows in this dataset."
            return f"This dataset contains {count} duplicate rows."
        return "Duplicate-row statistics are not available in the dataset profile."

    if any(term in question_text for term in ("numerical", "numeric", "categorical", "data types", "column types")):
        numeric_columns = []
        categorical_columns = []
        identifier_columns = []
        other_columns = []
        for item in columns:
            if not isinstance(item, dict):
                continue
            name = item.get("column_name", "Unknown")
            dtype = str(item.get("data_type", "")).lower()
            normalized_name = name.lower().replace(" ", "_")
            if normalized_name == "id" or normalized_name.endswith("_id"):
                identifier_columns.append(name)
            elif any(token in dtype for token in ("int", "float", "double", "decimal", "numeric")):
                numeric_columns.append(name)
            elif any(token in dtype for token in ("object", "str", "string", "category", "bool")):
                categorical_columns.append(name)
            else:
                other_columns.append(f"{name} ({dtype or 'unknown type'})")
        answer = (
            "Numerical columns: " + (", ".join(numeric_columns) or "None") +
            "\nCategorical columns: " + (", ".join(categorical_columns) or "None")
        )
        if identifier_columns:
            answer += "\nIdentifier columns (not analytical measures): " + ", ".join(identifier_columns)
        if other_columns:
            answer += "\nOther data types: " + ", ".join(other_columns)
        return answer

    statistic_terms = ("minimum", "maximum", "average", "mean", "min", "max")
    if any(term in question_text for term in statistic_terms):
        requested = []
        if "minimum" in question_text or "min" in question_text:
            requested.append(("minimum", "minimum"))
        if "maximum" in question_text or "max" in question_text:
            requested.append(("maximum", "maximum"))
        if "average" in question_text or "mean" in question_text:
            requested.append(("average", "average"))
        # Resolve the metric from an exact column name or a clear natural-language alias.
        selected = None
        for item in columns:
            if not isinstance(item, dict):
                continue
            name = str(item.get("column_name", ""))
            normalized = name.lower().replace("_", " ")
            if name and (name.lower() in question_text or normalized in question_text):
                selected = item
                break
        if selected is None and "delivery" in question_text:
            selected = next(
                (item for item in columns if isinstance(item, dict)
                 and "delivery" in str(item.get("column_name", "")).lower()),
                None,
            )
        if selected is not None and requested:
            name = selected.get("column_name", "the selected column")
            lines = []
            for label, key in requested:
                value = selected.get(key)
                if value is not None:
                    lines.append(f"{label.title()} {name}: {_format_value(value)}")
            if lines:
                return "\n".join(lines)
            return f"Minimum, maximum and average statistics are unavailable for {name}."

    if any(term in question_text for term in ("missing", "null", "blank", "empty value")):
        missing_by_column = []
        total_missing = 0
        complete_counts = True

        for item in columns:
            if not isinstance(item, dict):
                continue
            count = item.get("missing_values")
            if not isinstance(count, (int, float)):
                complete_counts = False
                continue
            total_missing += count
            if count > 0:
                missing_by_column.append(
                    f"{item.get('column_name', 'Unknown')}: {_format_value(count)}"
                )

        if complete_counts:
            if total_missing == 0:
                return "There are no missing values in this dataset."
            details = "; ".join(missing_by_column)
            return (
                f"This dataset contains {_format_value(total_missing)} missing values. "
                f"By column: {details}."
            )
        return "Missing-value statistics are not fully available in the dataset profile."

    total_rows = data.get("total_rows", profile.row_count)
    total_columns = data.get("total_columns", len(profile.columns))
    memory_usage = data.get("memory_usage_bytes")

    answer = "Dataset Overview\n"
    answer += "================\n"

    if total_rows is not None:
        answer += f"Total rows: {_format_value(total_rows)}\n"

    answer += f"Total columns: {_format_value(total_columns)}\n"

    if duplicate_rows is not None:
        answer += f"Duplicate rows: {_format_value(duplicate_rows)}\n"

    if memory_usage is not None:
        answer += f"Memory usage: {_format_value(memory_usage)} bytes\n"

    answer += "\nColumn Details\n"

    for column in columns:
        if not isinstance(column, dict):
            continue

        name = column.get("column_name", "Unknown")
        dtype = column.get("data_type", "Unknown")
        missing = column.get("missing_values")
        unique = column.get("unique_values")

        answer += f"\n- {name}\n"
        answer += f"  Data type: {dtype}\n"

        if missing is not None:
            answer += f"  Missing values: {_format_value(missing)}\n"

        if column.get("missing_percentage") is not None:
            answer += f"  Missing percentage: {column['missing_percentage']}%\n"

        if unique is not None:
            answer += f"  Unique values: {_format_value(unique)}\n"

        samples = column.get("sample_values")
        if isinstance(samples, list) and samples:
            answer += f"  Sample values: {', '.join(map(str, samples))}\n"

    if not columns:
        answer += "\nDetailed column statistics are unavailable.\n"
        for column in profile.columns:
            answer += f"- {column.name}: {column.data_type or 'Unknown'}\n"

    return answer.strip()


# --------------------------------------------------
# 2. MAIN AGENT ORCHESTRATOR
# --------------------------------------------------


def process_request(request: AgentRequest) -> AgentResponse:
    """Coordinate the AI Data Analyst Agent."""

    # STEP 1: Obtain dataset schema
    try:
        if request.dataset_profile is None:
            dataset_profile = fetch_dataset_profile(
                request.dataset_id
            )
            request = request.model_copy(
                update={"dataset_profile": dataset_profile}
            )

    except Exception as error:
        return AgentResponse(
            status="error",
            answer=f"Unable to fetch dataset profile: {error}",
            plan=None,
            results=None,
            warnings=[],
        )

    # STEP 2: Retrieve previous conversation context
    conversation_context = ""

    if request.session_id:
        conversation_context = conversation_memory.get_context(
            session_id=request.session_id,
            dataset_id=request.dataset_id,
        )

    # STEP 3: Generate analysis plan
    try:
        if conversation_context:
            plan = create_analysis_plan(
                request,
                conversation_context=conversation_context,
            )
        else:
            plan = create_analysis_plan(request)

    except Exception as error:
        return AgentResponse(
            status="error",
            answer=f"Unable to create analysis plan: {error}",
            plan=None,
            results=None,
            warnings=[],
        )

    # STEP 4: Handle clarification
    if plan.needs_clarification and plan.intent != Intent.EXPLAIN:
        clarification_answer = plan.clarification_question or ""

        _save_conversation_turn(
            request=request,
            plan=plan,
            answer=clarification_answer,
            status="needs_clarification",
        )

        return AgentResponse(
            status="needs_clarification",
            answer=plan.clarification_question,
            plan=plan,
            results=None,
            warnings=[
                "Analytics execution was stopped because "
                "clarification is required."
            ],
        )

    # STEP 5: Handle PROFILE intent
    if plan.intent == Intent.PROFILE:
        profile = request.dataset_profile
        answer = generate_profile_answer(profile, request.question)

        profile_results = (
            profile.profile_data
            if profile.profile_data
            else {
                "dataset_id": profile.dataset_id,
                "total_rows": profile.row_count,
                "total_columns": len(profile.columns),
                "columns": [
                    column.model_dump()
                    for column in profile.columns
                ],
            }
        )

        _save_conversation_turn(
            request=request,
            plan=plan,
            answer=answer,
            status="success",
        )

        return AgentResponse(
            status="success",
            answer=answer,
            plan=plan,
            results=profile_results,
            warnings=[],
        )

    # STEP 6: Handle EXPLAIN-only intent using RAG
    if plan.intent == Intent.EXPLAIN:
        rag_domain = get_rag_domain(request.domain)

        if rag_domain is None:
            domain_name = getattr(
                request.domain, "value", request.domain
            )
            answer = (
                f"Knowledge retrieval is not configured for "
                f"the '{domain_name}' domain yet."
            )

            _save_conversation_turn(
                request=request,
                plan=plan,
                answer=answer,
                status="success",
            )

            return AgentResponse(
                status="success",
                answer=answer,
                plan=plan,
                results=None,
                source_ids=[],
                warnings=[
                    "No RAG knowledge base is configured for this domain."
                ],
            )

        try:
            pipeline = RetrievalPipeline(domain=rag_domain)

            retrieved_chunks = pipeline.retrieve(
                request.question,
                n_results=3,
            )

            rag_result = generate_rag_answer(
                request.question,
                retrieved_chunks,
            )

            answer = rag_result["answer"]
            source_ids = rag_result["source_ids"]
            source_documents = sorted({
                chunk.get("metadata", {}).get("source")
                for chunk in retrieved_chunks
                if chunk.get("id") in source_ids
                and chunk.get("metadata", {}).get("source")
            })

            _save_conversation_turn(
                request=request,
                plan=plan,
                answer=answer,
                status="success",
            )

            return AgentResponse(
                status="success",
                answer=answer,
                plan=plan,
                results={
                    "retrieved_count": len(retrieved_chunks),
                    "sources": source_ids,
                    "source_documents": source_documents,
                },
                source_ids=source_ids,
                warnings=[],
            )

        except Exception as error:
            return AgentResponse(
                status="error",
                answer=f"RAG execution failed: {error}",
                plan=plan,
                results=None,
                source_ids=[],
                warnings=[],
            )

    # STEP 7: Execute intents supported by the existing analytics API.
    executable_intents = {
        Intent.AGGREGATE,
        Intent.TREND,
        Intent.COMPARE,
    }
    if plan.intent not in executable_intents or plan.operation is None:
        return AgentResponse(
            status="error",
            answer=(
                f"The '{plan.intent.value}' intent cannot be executed "
                "by the current analytics engine. Try an aggregate, "
                "trend, or category-comparison question."
            ),
            plan=plan,
            results=None,
            warnings=[
                "The analytics engine currently supports single-metric "
                "aggregations with optional grouping and filters."
            ],
        )

    # STEP 8: Execute analytics
    try:
        results = execute_analytics_request(
            dataset_id=request.dataset_id,
            plan=plan,
        )

        # STEP 9: Generate analytics answer
        filtered_rows = results.get("filtered_rows")
        warnings = []

        if filtered_rows == 0:
            answer = (
                "No records matched the requested filters. "
                "Try changing or removing the filters."
            )
            warnings.append(
                "The analytics query returned no matching rows."
            )
        else:
            answer = generate_answer(plan, results)

        # STEP 10: Execute hybrid RAG when knowledge_question exists
        source_ids = []

        if plan.knowledge_question:
            rag_domain = get_rag_domain(request.domain)

            if rag_domain is None:
                warnings.append(
                    "No knowledge base is configured for this domain."
                )
            else:
                try:
                    pipeline = RetrievalPipeline(domain=rag_domain)

                    retrieved_chunks = pipeline.retrieve(
                        plan.knowledge_question,
                        n_results=3,
                    )

                    rag_result = generate_rag_answer(
                        plan.knowledge_question,
                        retrieved_chunks,
                    )

                    rag_answer = rag_result.get("answer", "")
                    source_ids = rag_result.get("source_ids", [])
                    source_documents = sorted({
                        chunk.get("metadata", {}).get("source")
                        for chunk in retrieved_chunks
                        if chunk.get("id") in source_ids
                        and chunk.get("metadata", {}).get("source")
                    })

                    if rag_answer:
                        answer += (
                            "\n\nKnowledge-Based Explanation:\n"
                            + rag_answer
                        )

                    results["knowledge"] = {
                        "retrieved_count": len(retrieved_chunks),
                        "sources": source_ids,
                        "source_documents": source_documents,
                    }

                except Exception as rag_error:
                    warnings.append(
                        f"Knowledge retrieval failed: {rag_error}"
                    )

        # STEP 11: Save successful interaction
        _save_conversation_turn(
            request=request,
            plan=plan,
            answer=answer,
            status="success",
        )

        return AgentResponse(
            status="success",
            answer=answer,
            plan=plan,
            results=results,
            source_ids=source_ids,
            warnings=warnings,
        )

    except Exception as error:
        return AgentResponse(
            status="error",
            answer=f"Analytics execution failed: {error}",
            plan=plan,
            results=None,
            warnings=[],
        )
