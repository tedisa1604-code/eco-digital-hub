export const metadata = { title: "How It Works" };
export default function Page() {
  return (
    <div className="container-page max-w-3xl py-12">
      <h1 className="text-3xl">How It Works</h1>
      <div className="mt-6 space-y-4 leading-relaxed"><h2 className="text-xl">For clients</h2><ol className="list-decimal space-y-2 pl-5"><li>Create a free client account and verify your email.</li><li>Post a job with a clear description, budget in ETB or USD, required skills and any screening questions.</li><li>Review proposals, shortlist candidates, invite freelancers you find, and talk to them before hiring.</li><li>Hire with a contract that records the agreed scope, amount, deadline and deliverables.</li><li>Approve the work, complete the contract and leave a review.</li></ol><h2 className="text-xl">For freelancers</h2><ol className="list-decimal space-y-2 pl-5"><li>Create a freelancer account and complete your profile: title, skills, rate, experience and portfolio.</li><li>Search and filter jobs, save the ones you like, and submit proposals with your price and timeline.</li><li>Track each proposal from submitted to accepted.</li><li>Deliver the work through the contract and build your reputation with reviews.</li></ol><h2 className="text-xl">Payments</h2><p>Online payment through Ethiopian providers is being set up. Eco Digital Hub never marks a payment as complete until the payment provider confirms it.</p></div>
    </div>
  );
}
