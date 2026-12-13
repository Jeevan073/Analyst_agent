
from ai_agent.agent import process_request
from ai_agent.contracts import AgentRequest, Domain


DATASET_ID = "ds_e8f0c264b3694158b1214a82c38afaa9"


TEST_CASES = [
    "Show total Sales for California.",
    "Calculate total Sales where Sales is greater than 500.",
    "Show total Sales for Technology products in the East region.",
    "Show the top 5 states by total Sales.",
    "Show the bottom 5 states by total Sales.",
    "Show the top 10 products by Profit.",
]


def main():
    for question in TEST_CASES:

        print("\n" + "=" * 70)
        print(f"QUESTION: {question}")
        print("=" * 70)

        request = AgentRequest(
            question=question,
            dataset_id=DATASET_ID,
            domain=Domain.SALES,
        )

        response = process_request(request)

        print("\nAGENT RESPONSE:")
        print(response.model_dump_json(indent=2))


if __name__ == "__main__":
    main()
