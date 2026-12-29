import { Link } from "react-router-dom";
import { buttonVariants } from "@/components/ui/button";
import { policy } from "@/content/shop";
import { ContentPage } from "@/features/content/ContentPage";
import { useT } from "@/i18n";

/* /returns-policy: the rules the API enforces for returns, and how to ask for one. */
export default function ReturnsPolicyPage() {
  const days = policy.returnWindowDays;
  const { lang, dict } = useT();
  const t = dict.infoPages;
  const isKm = lang === "km";
  const isZh = lang === "zh-CN";

  const title = isZh ? "退货政策" : isKm ? "គោលការណ៍ប្តូរ និងសងត្រឡប់" : "Returns policy";
  const eyebrow = isZh ? "帮助" : isKm ? "ជំនួយ" : "Help";
  const lead = isZh
    ? `改变主意或图书在配送中受损？纸质图书可在送达后 ${days} 天内通过账户直接申请退货。`
    : isKm
      ? `សៀវភៅបោះពុម្ពអាចស្នើសុំប្តូរ ឬសងត្រឡប់បានក្នុងរយៈពេល ${days} ថ្ងៃបន្ទាប់ពីបានប្រគល់ជូន។ អ្នកអាចចាប់ផ្តើមការស្នើសុំដោយផ្ទាល់តាមរយៈគណនីរបស់អ្នក។`
      : `Changed your mind or a book arrived damaged? Printed books can be sent back within ${days} days of delivery. You start the return from your account.`;

  const facts = isZh
    ? [
        { value: `${days} 天`, label: "自订单送达之日起计算" },
        { value: "纸质图书", label: "适用于精装与平装；电子书和有声书不支持退货" },
        { value: "在线申请", label: "在账户中的已送达订单页直接提交" },
      ]
    : isKm
      ? [
          { value: `${days} ថ្ងៃ`, label: "គិតចាប់ពីថ្ងៃដែលការបញ្ជាទិញត្រូវបានប្រគល់ជូន" },
          { value: "សៀវភៅបោះពុម្ព", label: "ក្របក្រាស់ និងក្របស្តើង (មិនរាប់បញ្ចូល Ebook ឬ Audiobook)" },
          { value: "តាមអនឡាញ", label: "ស្នើសុំយ៉ាងងាយស្រួលពីទំព័រការបញ្ជាទិញក្នុងគណនីរបស់អ្នក" },
        ]
      : [
          { value: `${days} days`, label: "from the day your order is delivered" },
          { value: "Printed", label: "hardcovers and paperbacks; not ebooks or audiobooks" },
          { value: "Online", label: "request it from the order in your account" },
        ];

  const sections = isZh
    ? [
        {
          id: "window",
          title: "退货期限",
          body: (
            <>
              <p>
                你可以在订单送达后的 <strong>{days} 天内</strong>申请退货。账户中的订单详情页会在「申请退货」旁显示具体截止日期，逾期后该按钮将自动关闭。
              </p>
              <p>尚未送达的订单无法申请退货；如订单仍处于“待处理”状态，可直接取消订单。</p>
            </>
          ),
        },
        {
          id: "what",
          title: "可退商品范围",
          body: (
            <ul>
              <li>已送达订单中的精装及平装纸质图书，可退数量不超过购买数量。</li>
              <li>电子书和有声书不支持退货。</li>
              <li>每笔订单同时只能有一条进行中的退货申请。如需退回同笔订单中的其他图书，请等待审核结果或先撤回原申请后再提交。</li>
              <li>在退货申请审核完成前，请将图书妥善保存在原包装中。</li>
            </ul>
          ),
        },
        {
          id: "how",
          title: "如何申请退货",
          body: (
            <>
              <ol className="mt-4 grid list-decimal gap-2 pl-5 marker:font-semibold marker:text-primary">
                <li className="pl-1">
                  在账户中打开<Link to="/account/orders?status=delivered">已送达订单</Link>。
                </li>
                <li className="pl-1">点击「申请退货」。</li>
                <li className="pl-1">勾选要退回的图书及数量；如图书破损，请填写具体说明。</li>
                <li className="pl-1">说明退货原因并提交申请。</li>
              </ol>
              <p>
                提交后可在<Link to="/account/returns">我的退货</Link>中实时查看进度及预计退款金额。
              </p>
            </>
          ),
        },
        {
          id: "next",
          title: "提交后的流程",
          body: (
            <ul>
              <li>
                <strong>已申请（Requested）：</strong> 店铺正在审核你的申请，审核期间可以随时撤回。
              </li>
              <li>
                <strong>已同意（Approved）：</strong> 申请已通过，店铺收到并检查退回的图书后将办理退款。
              </li>
              <li>
                <strong>未通过（Rejected）：</strong> 店铺会在退货单留言中说明原因。
              </li>
              <li>
                <strong>已退款（Refunded）：</strong> 退款已完成，退货单上显示的金额为最终退款金额。
              </li>
            </ul>
          ),
        },
        {
          id: "refunds",
          title: "退款金额如何计算",
          body: (
            <>
              <p>
                退款金额按你为退回图书实际支付的金额计算。如订单使用了优惠码，将按比例扣除对应图书分摊的优惠金额，确保退款不超过实付金额。原订单运费不予退还。
              </p>
              <p>例如：两本书分别售价 $20.00 和 $10.00，使用 10% 优惠码（共减 $3.00）。退回 $20.00 的图书时，其分摊优惠为 $2.00，因此实退金额为 $18.00。</p>
            </>
          ),
        },
        {
          id: "help",
          title: "错发或破损图书",
          body: (
            <p>
              如果收到的图书有破损或与订单不符，请在提交退货申请时于备注中说明，或通过<Link to="/contact">联系我们</Link>与客服联系，我们会为你更换或全额退款。
            </p>
          ),
        },
      ]
    : isKm
    ? [
        {
          id: "window",
          title: "កាលកំណត់នៃការសងត្រឡប់",
          body: (
            <>
              <p>
                អ្នកអាចស្នើសុំប្តូរ ឬសងត្រឡប់សៀវភៅបានក្នុងរយៈពេល <strong>{days} ថ្ងៃ បន្ទាប់ពីការបញ្ជាទិញត្រូវបានប្រគល់ជូន</strong>។ កាលបរិច្ឆេទចុងក្រោយត្រូវបានបង្ហាញលើព័ត៌មានលម្អិតនៃការបញ្ជាទិញក្នុងគណនីរបស់អ្នក នៅក្បែរប៊ូតុង “ស្នើសុំប្តូរទំនិញ”។ បន្ទាប់ពីកាលកំណត់នេះ ប៊ូតុងនឹងត្រូវបិទដោយស្វ័យប្រវត្តិ។
              </p>
              <p>ការបញ្ជាទិញដែលមិនទាន់បានប្រគល់ជូន មិនអាចស្នើសុំប្តូរបានទេ៖ ប្រសិនបើការបញ្ជាទិញនៅស្ថិតក្នុងស្ថានភាព “រង់ចាំ” អ្នកអាចជ្រើសរើសលុបចោលការបញ្ជាទិញបាន។</p>
            </>
          ),
        },
        {
          id: "what",
          title: "លក្ខខណ្ឌសៀវភៅដែលអាចសងត្រឡប់",
          body: (
            <ul>
              <li>សៀវភៅក្របក្រាស់ និងក្របស្តើងដែលបានទិញ និងប្រគល់ជូនរួចរាល់។</li>
              <li>សៀវភៅអេឡិចត្រូនិក (Ebooks) និងសៀវភៅសំឡេង (Audiobooks) មិនអាចសងត្រឡប់បានទេ។</li>
              <li>
                ការបញ្ជាទិញមួយអាចធ្វើការស្នើសុំប្តូរទំនិញម្តងមួយបាន។ ប្រសិនបើបានស្នើសុំរួចហើយ សូមរង់ចាំការឆ្លើយតប ឬដកសំណើវិញ មុននឹងស្នើសុំសម្រាប់សៀវភៅផ្សេងទៀត។
              </li>
              <li>សូមរក្សាសៀវភៅក្នុងសភាពដើម និងក្នុងកញ្ចប់វេចខ្ចប់ដើមរហូតដល់សំណើត្រូវបានឆ្លើយតប។</li>
            </ul>
          ),
        },
        {
          id: "how",
          title: "របៀបស្នើសុំប្តូរទំនិញ",
          body: (
            <>
              <ol className="mt-4 grid list-decimal gap-2 pl-5 marker:font-semibold marker:text-primary">
                <li className="pl-1">
                  ចូលទៅកាន់ទំព័រ <Link to="/account/orders?status=delivered">ការបញ្ជាទិញដែលបានប្រគល់ជូន</Link> ក្នុងគណនីរបស់អ្នក។
                </li>
                <li className="pl-1">ចុចលើពាក្យ “ស្នើសុំប្តូរទំនិញ” (Request a return)។</li>
                <li className="pl-1">ជ្រើសរើសសៀវភៅ និងចំនួនដែលចង់សងត្រឡប់ ព្រមទាំងភ្ជាប់កំណត់សម្គាល់ប្រសិនបើមានការខូចខាត។</li>
                <li className="pl-1">បញ្ជាក់មូលហេតុនៃការសងត្រឡប់ ហើយចុចបញ្ជូនសំណើ។</li>
              </ol>
              <p>អ្នកអាចពិនិត្យតាមដានសំណើរបស់អ្នកភ្លាមៗនៅក្នុងទំព័រ <Link to="/account/returns">ការសងត្រឡប់របស់អ្នក</Link> ជាមួយនឹងការប៉ាន់ស្មានទឹកប្រាក់ដែលត្រូវទទួលបានមកវិញ។</p>
            </>
          ),
        },
        {
          id: "next",
          title: "ដំណាក់កាលបន្ទាប់ពីការស្នើសុំ",
          body: (
            <ul>
              <li>
                <strong>បានស្នើសុំ (Requested):</strong> ហាងកំពុងពិនិត្យសំណើរបស់អ្នក។ អ្នកនៅតែអាចដកសំណើវិញបាន។
              </li>
              <li>
                <strong>បានអនុម័ត (Approved):</strong> សំណើត្រូវបានទទួលយក។ ការសងប្រាក់វិញនឹងធ្វើឡើងបន្ទាប់ពីហាងបានទទួល និងពិនិត្យសៀវភៅរួចរាល់។
              </li>
              <li>
                <strong>មិនទទួលយក (Not accepted):</strong> ហាងនឹងបញ្ជាក់មូលហេតុច្បាស់លាស់នៅក្នុងកំណត់សម្គាល់នៃសំណើ។
              </li>
              <li>
                <strong>បានសងប្រាក់វិញ (Refunded):</strong> ទឹកប្រាក់ត្រូវបានទូទាត់សងត្រឡប់ជូនអ្នករួចរាល់។
              </li>
            </ul>
          ),
        },
        {
          id: "refunds",
          title: "ចំនួនទឹកប្រាក់ដែលទទួលបានមកវិញ",
          body: (
            <>
              <p>
                អ្នកនឹងទទួលបានប្រាក់វិញតាមចំនួនពិតប្រាកដដែលអ្នកបានចំណាយលើសៀវភៅដែលបានសងត្រឡប់។ ប្រសិនបើការបញ្ជាទិញរបស់អ្នកបានប្រើប្រាស់ប័ណ្ណបញ្ចុះតម្លៃ (Coupon) ចំនួនបញ្ចុះតម្លៃនឹងត្រូវដកចេញតាមសមាមាត្រនៃសៀវភៅនីមួយៗ ដូច្នេះអ្នកមិនអាចទទួលបានលើសពីចំនួនដែលបានបង់ឡើយ។ សេវាដឹកជញ្ជូនមិនត្រូវបានសងត្រឡប់ទេ។
              </p>
              <p>ឧទាហរណ៍៖ សៀវភៅពីរតម្លៃ $20.00 និង $10.00 ដោយប្រើប័ណ្ណបញ្ចុះតម្លៃ 10% (បញ្ចុះ $3.00)។ ប្រសិនបើសងត្រឡប់សៀវភៅ $20.00 ចំនួនបញ្ចុះតម្លៃដែលត្រូវដកចេញគឺ $2.00 ដូច្នេះអ្នកទទួលបានប្រាក់សងវិញចំនួន $18.00។</p>
            </>
          ),
        },
        {
          id: "help",
          title: "សៀវភៅខុស ឬមានការខូចខាត",
          body: (
            <p>
              ប្រសិនបើកញ្ចប់សៀវភៅដែលអ្នកបានទទួលមានកំហុស ឬខូចខាត សូមថតរូបភាព និងភ្ជាប់មកជាមួយពេលធ្វើការស្នើសុំតាមអនឡាញ ឬទាក់ទងមកយើងខ្ញុំតាមរយៈ <Link to="/contact">ទំព័រទំនាក់ទំនង</Link> ឬ Telegram។ ក្រុមការងារយើងនឹងជួយសម្របសម្រួលយ៉ាងឆាប់រហ័ស។
            </p>
          ),
        },
      ]
    : [
        {
          id: "window",
          title: "When you can return",
          body: (
            <>
              <p>
                You can ask for a return for <strong>{days} days after your order is delivered</strong>. The last day is shown on the order in your
                account, next to Request a return. After that the window closes and the button goes away.
              </p>
              <p>Orders that haven't been delivered yet can't be returned: if an order is still pending, you can cancel it instead.</p>
            </>
          ),
        },
        {
          id: "what",
          title: "What can be returned",
          body: (
            <ul>
              <li>Hardcovers and paperbacks from a delivered order, up to the number you bought.</li>
              <li>Ebooks and audiobooks can't be returned.</li>
              <li>
                One return request per order at a time. If you've already asked, wait for the answer or withdraw it, then ask again for the other books.
              </li>
              <li>Keep the books in the packaging they came in until the return is answered.</li>
            </ul>
          ),
        },
        {
          id: "how",
          title: "How to ask for a return",
          body: (
            <>
              <ol className="mt-4 grid list-decimal gap-2 pl-5 marker:font-semibold marker:text-primary">
                <li className="pl-1">
                  Open the order in <Link to="/account/orders?status=delivered">your delivered orders</Link>.
                </li>
                <li className="pl-1">Choose Request a return.</li>
                <li className="pl-1">Tick the books to send back and how many, and add a note for any that are damaged.</li>
                <li className="pl-1">Tell us why you're returning them, and send the request.</li>
              </ol>
              <p>You'll see the request straight away in <Link to="/account/returns">your returns</Link>, with an estimate of your refund.</p>
            </>
          ),
        },
        {
          id: "next",
          title: "What happens next",
          body: (
            <ul>
              <li>
                <strong>Requested:</strong> the shop is looking at it. You can still withdraw it.
              </li>
              <li>
                <strong>Approved:</strong> the return is accepted; the refund follows once the shop has received and checked the books.
              </li>
              <li>
                <strong>Not accepted:</strong> the shop explains why in a note on the return.
              </li>
              <li>
                <strong>Refunded:</strong> your refund has been paid, and the amount on the return is final.
              </li>
            </ul>
          ),
        },
        {
          id: "refunds",
          title: "How much you get back",
          body: (
            <>
              <p>
                You get back what you paid for the returned books. If your order used a coupon, each book's share of the discount is taken off, so you
                never get back more than you paid. The delivery fee isn't refunded.
              </p>
              <p>For example: two books at $20.00 and $10.00 with a 10% coupon ($3.00 off). Return the $20.00 book and its share of the discount is $2.00, so you get back $18.00.</p>
            </>
          ),
        },
        {
          id: "help",
          title: "Wrong or damaged books",
          body: (
            <p>
              If a book arrived damaged or wasn't what you ordered, let us know in the note when you request the return. We'll replace it or refund it in full.
            </p>
          ),
        },
      ];

  return (
    <ContentPage
      title={title}
      eyebrow={eyebrow}
      lead={lead}
      facts={facts}
      highlight={
        <section aria-labelledby="steps-title" className="grid gap-4">
          <h2 id="steps-title" className="font-display text-[clamp(1.6rem,2.6vw,2rem)] leading-[1.15]">
            {t.returnSteps}
          </h2>
          <ol className="grid gap-3 md:grid-cols-3">
            {[t.returnStep1, t.returnStep2, t.returnStep3].map((step, i) => (
              <li key={step} className="grid content-start gap-2 rounded-xl border border-border bg-surface-1 p-4">
                <span className="grid size-8 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="text-[15px]">{step}</span>
              </li>
            ))}
          </ol>
          <Link to="/account/returns" className={buttonVariants({ className: "justify-self-start" })}>
            {t.startReturn}
          </Link>
        </section>
      }
      sections={sections}
      related={[
        { to: "/shipping", label: t.pages.shipping },
        { to: "/terms#returns", label: t.pages.terms },
      ]}
    />
  );
}
