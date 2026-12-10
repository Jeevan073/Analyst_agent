from ai_agent.agent import process_request
from ai_agent.contracts import AgentRequest, Domain


DATASET_ID = "ds_e8f0c264b3694158b1214a82c38afaa9"


TEST_CASES = [
    ("What is the total Sales?", "sum"),
    ("What is the average Sales?", "mean"),
    ("What is the median Sales?", "median"),
    ("What is the highest Sales value?", "max"),
    ("What is the lowest Sales value?", "min"),
    ("How many non-empty Sales values are there?", "count"),
    ("How many rows are in this dataset?", "count_rows"),
    ("How many distinct Category values are there?", "distinct_count"),
]


def main():
    for question, expected_operation in TEST_CASES:

        print("\n" + "=" * 65)
        print(f"QUESTION: {question}")
        print(f"EXPECTED OPERATION: {expected_operation}")
        print("=" * 65)

        request = AgentRequest(
            question=question,
            dataset_id=DATASET_ID,
            domain=Domain.SALES,
        )

        response = process_request(request)

        print("\nAGENT RESPONSE:")
        print(response.model_dump_json(indent=2))

        if response.status == "success":
            actual_operation = (
                response.plan.operation.value
                if response.plan and response.plan.operation
                else None
            )

            if actual_operation == expected_operation:
                print("\nPASS: Correct operation selected!")
            else:
                print(
                    f"\nMISMATCH: Expected {expected_operation}, "
                    f"got {actual_operation}"
                )

        elif response.status == "needs_clarification":
            print("\nCLARIFICATION:", response.answer)

        else:
            print("\nERROR:", response.answer)


if __name__ == "__main__":
    main()