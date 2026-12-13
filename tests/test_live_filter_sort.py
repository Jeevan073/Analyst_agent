
from ai_agent.agent import process_request
from ai_agent.contracts import AgentRequest, Domain


DATASET_ID = "ds_e8f0c264b3694158b1214a82c38afaa9"


TEST_CASES = [
    "Show total Sales by Region.",
    "Show total Sales for Atlantis.",
    "Calculate total Sales where Sales is greater than 999999999.",
    "Show average Profit for Furniture in the West region.",
    "Show the top 1000 states by total Sales.",
    "Calculate the average of Customer Name.",
    "Show total Sales by an unknown column.",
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
