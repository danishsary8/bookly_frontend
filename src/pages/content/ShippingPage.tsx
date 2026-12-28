import { Banknote, Truck } from "lucide-react";
import { Link } from "react-router-dom";
import { delivery, policy } from "@/content/shop";
import { ContentPage } from "@/features/content/ContentPage";
import { useT } from "@/i18n";

/* /shipping: what delivery costs, where and how fast, paying the courier, following an order. */
export default function ShippingPage() {
  const { lang, dict } = useT();
  const t = dict.infoPages;
  const isKm = lang === "km";
  const isZh = lang === "zh-CN";

  const title = isZh ? "配送说明" : isKm ? "ការដឹកជញ្ជូន និងការប្រគល់ទំនិញ" : "Shipping & delivery";
  const eyebrow = isZh ? "帮助" : isKm ? "ជំនួយ" : "Help";
  const lead = isZh
    ? "纸质图书配送上门，可选择货到付款或 Bakong KHQR。电子书和有声书无需配送，免运费。"
    : isKm
      ? "សៀវភៅបោះពុម្ពនឹងត្រូវបានដឹកជញ្ជូនដល់មាត់ទ្វាររបស់អ្នក ហើយអ្នកអាចទូទាត់ប្រាក់ជូនអ្នកដឹកជញ្ជូនពេលទំនិញមកដល់។ សៀវភៅអេឡិចត្រូនិក (Ebooks) និងសៀវភៅសំឡេង (Audiobooks) មិនគិតថ្លៃសេវាដឹកជញ្ជូនទេ។"
      : "Printed books come to your door and you pay the courier when they arrive. Ebooks and audiobooks need no delivery at all.";

  const facts = isZh
    ? [
        { value: `$${policy.shippingFeesUsd.phnomPenh}`, label: `金边每单运费（其他省份 $${policy.shippingFeesUsd.provinces}）` },
        { value: `满 $${policy.freeShippingThresholdUsd} 免运费`, label: `纸质图书订单满 $${policy.freeShippingThresholdUsd} 全柬免运费` },
        { value: "货到付款 / KHQR", label: "支持美元或柬埔寨瑞尔向配送员付现，或扫码付款" },
      ]
    : isKm
      ? [
          { value: `$${policy.shippingFeesUsd.phnomPenh}`, label: `សេវាដឹកក្នុងរាជធានីភ្នំពេញ ($${policy.shippingFeesUsd.provinces} ទៅកាន់បណ្តាខេត្ត)` },
          { value: `លើស $${policy.freeShippingThresholdUsd}`, label: `ដឹកជញ្ជូនឥតគិតថ្លៃសម្រាប់ការបញ្ជាទិញចាប់ពី $${policy.freeShippingThresholdUsd} ឡើងទៅ` },
          { value: "សាច់ប្រាក់", label: "ទូទាត់ពេលទទួលទំនិញ (COD) ជាប្រាក់ដុល្លារ ឬរៀល" },
        ]
      : [
          { value: `$${policy.shippingFeesUsd.phnomPenh}`, label: `delivery per order in Phnom Penh ($${policy.shippingFeesUsd.provinces} to the provinces)` },
          { value: `Free over $${policy.freeShippingThresholdUsd}`, label: `free delivery on printed book orders of $${policy.freeShippingThresholdUsd} or more` },
          { value: "Cash", label: "paid to the courier, in US dollars or riel" },
        ];

  const sections = isZh
    ? [
        {
          id: "cost",
          title: "运费标准",
          body: (
            <>
              <p>
                每笔包含纸质图书（精装或平装）的订单仅收取一次统一运费：金边 <strong>${policy.shippingFeesUsd.phnomPenh}</strong>，干拉省 <strong>${policy.shippingFeesUsd.kandal}</strong>，其他省份 <strong>${policy.shippingFeesUsd.provinces}</strong>，偏远省份 <strong>${policy.shippingFeesUsd.remote}</strong>。运费不按本数叠加，一次买多本图书也只收一笔运费。
              </p>
              <p>
                <strong>免运费：</strong>纸质图书订单金额满 <strong>${policy.freeShippingThresholdUsd} 即可享受全柬埔寨 25 个省级行政区免运费</strong>。
              </p>
              <p>仅含电子书或有声书的订单无需运费。具体运费与总价将在结算页提交订单前清晰显示。</p>
            </>
          ),
        },
        {
          id: "where",
          title: "配送范围与时效",
          body: (
            <>
              <p>配送覆盖柬埔寨全部 25 个省级行政区。配送时间自订单确认起按工作日（周一至周六）计算：</p>
              <ul>
                {delivery.areas.map((a) => (
                  <li key={a.area}>
                    <strong>{a.areaZh}：</strong> {a.timeZh}，${a.feeUsd}
                  </li>
                ))}
              </ul>
              <p>请确保收货地址中的联系电话畅通，方便配送员送达前与你联系。</p>
            </>
          ),
        },
        {
          id: "paying",
          title: "付款方式",
          body: (
            <>
              <p>
                Bookly 支持<strong>货到付款</strong>（图书送达后，用美元或订单上显示的柬埔寨瑞尔金额向配送员支付现金）以及 <strong>Bakong KHQR</strong>（使用 ABA、ACLEDA、Wing 等柬埔寨银行 App 扫码即时付款）。
              </p>
              <p>瑞尔金额按书店当日汇率由美元换算，因此不同日期的瑞尔总价可能会略有浮动。</p>
            </>
          ),
        },
        {
          id: "tracking",
          title: "查看配送进度",
          body: (
            <>
              <p>
                每笔订单都可在<Link to="/account/orders">我的订单</Link>中查看配送进度，状态将依次更新：
              </p>
              <ul>
                <li>
                  <strong>待处理（Pending）：</strong> 我们已收到订单，将尽快确认。
                </li>
                <li>
                  <strong>备货中（Processing）：</strong> 正在为你打包图书。
                </li>
                <li>
                  <strong>已发货（Shipped）：</strong> 包裹已交给配送员。
                </li>
                <li>
                  <strong>已送达（Delivered）：</strong> 图书已送达。送达后即可评价图书，纸质图书可在 {policy.returnWindowDays} 天内申请退货。
                </li>
              </ul>
              <p>你也可以在账户设置中绑定 Bookly Telegram 机器人，在订单打包、发货和送达时即时收到通知。</p>
            </>
          ),
        },
        {
          id: "changes",
          title: "修改或取消订单",
          body: (
            <p>
              订单处于“待处理”状态时，你可以在<Link to="/account/orders">我的订单</Link>中打开该订单并点击「取消订单」自行取消。
            </p>
          ),
        },
      ]
    : isKm
    ? [
        {
          id: "cost",
          title: "តម្លៃសេវាដឹកជញ្ជូន",
          body: (
            <>
              <p>
                រាល់ការបញ្ជាទិញសៀវភៅបោះពុម្ព (ក្របក្រាស់ ឬក្របស្តើង) មានតម្លៃដឹកជញ្ជូនថេរមួយគត់គឺ <strong>${policy.shippingFeesUsd.phnomPenh}</strong> សម្រាប់រាជធានីភ្នំពេញ និង <strong>${policy.shippingFeesUsd.provinces}</strong> សម្រាប់បណ្តាខេត្តនានា (ខេត្តកណ្តាលត្រឹមតែ ${policy.shippingFeesUsd.kandal} និងខេត្តដាច់ស្រយាល ${policy.shippingFeesUsd.remote})។ តម្លៃសេវាដឹកមិនប្រែប្រួលតាមចំនួនសៀវភៅនោះទេ ដូច្នេះការទិញសៀវភៅបីក្បាលគិតថ្លៃដឹកដូចទិញមួយក្បាលដែរ។
              </p>
              <p>
                ពិសេសជាងនេះទៅទៀត ការបញ្ជាទិញសៀវភៅបោះពុម្ពសរុបចាប់ពី <strong>${policy.freeShippingThresholdUsd} ឡើងទៅ នឹងទទួលបានការដឹកជញ្ជូនឥតគិតថ្លៃទូទាំង ២៥ រាជធានី-ខេត្ត</strong>។
              </p>
              <p>
                ការបញ្ជាទិញដែលមានតែ Ebook ឬ Audiobook មិនមានគិតថ្លៃសេវាដឹកជញ្ជូនឡើយ។
              </p>
            </>
          ),
        },
        {
          id: "where",
          title: "តំបន់ដឹកជញ្ជូន និងរយៈពេល",
          body: (
            <>
              <p>
                យើងដឹកជញ្ជូនទូទាំង ២៥ រាជធានី-ខេត្តក្នុងប្រទេសកម្ពុជា។ រយៈពេលដឹកជញ្ជូនត្រូវបានរាប់ចាប់ពីពេលការបញ្ជាទិញត្រូវបានបញ្ជាក់ ក្នុងថ្ងៃធ្វើការ (ថ្ងៃចន្ទ ដល់ ថ្ងៃសៅរ៍)៖
              </p>
              <ul>
                {delivery.areas.map((a) => (
                  <li key={a.area}>
                    <strong>{a.areaKm}:</strong> {a.timeKm}, ${a.feeUsd}
                  </li>
                ))}
              </ul>
              <p>សូមប្រាកដថាលេខទូរស័ព្ទលើអាសយដ្ឋានដឹកជញ្ជូនរបស់អ្នកអាចទាក់ទងបាន ដើម្បីឱ្យអ្នកដឹកជញ្ជូនអាចទូរស័ព្ទជូនដំណឹងពេលទៅដល់។</p>
            </>
          ),
        },
        {
          id: "paying",
          title: "ការទូទាត់ប្រាក់ជូនអ្នកដឹកជញ្ជូន",
          body: (
            <>
              <p>
                Bookly អនុវត្តតាមគោលការណ៍ទូទាត់ពេលទទួលទំនិញ (Cash on Delivery): មិនមានការកាត់ប្រាក់ជាមុននៅពេលអ្នកធ្វើការបញ្ជាទិញឡើយ។ អ្នកគ្រាន់តែបង់ប្រាក់សរុបជូនអ្នកដឹកជញ្ជូនពេលកញ្ចប់សៀវភៅមកដល់ ជាប្រាក់ដុល្លារអាមេរិក ឬប្រាក់រៀលតាមចំនួនដែលបានបង្ហាញលើវិក្កយបត្រ។
              </p>
              <p>តម្លៃជាប្រាក់រៀលត្រូវបានគណនាតាមអត្រាប្តូរប្រាក់ជាក់ស្តែងរបស់ហាងនៅថ្ងៃបញ្ជាទិញ។</p>
            </>
          ),
        },
        {
          id: "tracking",
          title: "ការតាមដានការបញ្ជាទិញ",
          body: (
            <>
              <p>
                រាល់ការបញ្ជាទិញមានប្រវត្តិតាមដានក្នុង <Link to="/account/orders">ការបញ្ជាទិញរបស់អ្នក</Link>។ ស្ថានភាពផ្លាស់ប្តូរតាមដំណាក់កាលដូចខាងក្រោម៖
              </p>
              <ul>
                <li>
                  <strong>រង់ចាំ (Pending):</strong> យើងបានទទួលការបញ្ជាទិញ ហើយនឹងពិនិត្យបញ្ជាក់ក្នុងពេលឆាប់ៗ។
                </li>
                <li>
                  <strong>កំពុងរៀបចំ (Processing):</strong> សៀវភៅរបស់អ្នកកំពុងត្រូវបានវេចខ្ចប់យ៉ាងប្រុងប្រយ័ត្ន។
                </li>
                <li>
                  <strong>បានបញ្ជូនចេញ (Shipped):</strong> កញ្ចប់សៀវភៅបានប្រគល់ជូនអ្នកដឹកជញ្ជូនហើយ។
                </li>
                <li>
                  <strong>បានប្រគល់ជូន (Delivered):</strong> កញ្ចប់សៀវភៅបានមកដល់ដៃអ្នក។ គិតចាប់ពីពេលនេះ អ្នកអាចវាយតម្លៃសៀវភៅ ឬស្នើសុំប្តូរ/សងត្រឡប់ក្នុងរយៈពេល {policy.returnWindowDays} ថ្ងៃ។
                </li>
              </ul>
              <p>
                អ្នកក៏អាចភ្ជាប់ Telegram Bot នៅក្នុងទំព័រគណនី ដើម្បីទទួលបានការជូនដំណឹងផ្ទាល់លើ Telegram ពេលការបញ្ជាទិញត្រូវបានបញ្ជូនចេញ។
              </p>
            </>
          ),
        },
        {
          id: "changes",
          title: "ការផ្លាស់ប្តូរ ឬលុបចោលការបញ្ជាទិញ",
          body: (
            <p>
              នៅពេលការបញ្ជាទិញស្ថិតក្នុងស្ថានភាព “រង់ចាំ” (Pending) អ្នកអាចលុបចោលការបញ្ជាទិញដោយខ្លួនឯងបាន ដោយចូលទៅកាន់ <Link to="/account/orders">ការបញ្ជាទិញរបស់អ្នក</Link> ហើយជ្រើសរើស “បោះបង់ការបញ្ជាទិញ”។
            </p>
          ),
        },
      ]
    : [
        {
          id: "cost",
          title: "What delivery costs",
          body: (
            <>
              <p>
                Every order with a printed book (hardcover or paperback) has one delivery fee: <strong>${policy.shippingFeesUsd.phnomPenh}</strong> in
                Phnom Penh and <strong>${policy.shippingFeesUsd.provinces}</strong> to the provinces ($2.00 for Kandal, $3.50 for remote provinces). It doesn't change with the number of books, so two
                novels and a cookbook cost the same to deliver as one paperback.
              </p>
              <p>
                <strong>Free delivery:</strong> Orders containing physical books totaling <strong>${policy.freeShippingThresholdUsd} or more receive free shipping</strong> across all 25 provinces in Cambodia.
              </p>
              <p>
                Orders with only ebooks or audiobooks have no delivery fee. The fee follows the delivery address you choose, and you'll see it, and the
                total, at checkout before you place the order.
              </p>
            </>
          ),
        },
        {
          id: "where",
          title: "Where we deliver and how long it takes",
          body: (
            <>
              <p>
                We deliver to all 25 provinces across Cambodia. Delivery times count from when your order is confirmed, on working days (Monday to Saturday):
              </p>
              <ul>
                {delivery.areas.map((a) => (
                  <li key={a.area}>
                    <strong>{a.area}:</strong> {a.time}, ${a.feeUsd}
                  </li>
                ))}
              </ul>
              <p>Check that the phone number on your delivery address is one you answer, in case the courier needs to reach you.</p>
            </>
          ),
        },
        {
          id: "paying",
          title: "Paying the courier",
          body: (
            <>
              <p>
                Bookly is cash on delivery: nothing is charged when you place an order. Pay the courier the order total when the books arrive, in US
                dollars or the riel amount shown on your order. Card and Bakong KHQR payments are coming soon.
              </p>
              <p>Prices in riel are worked out from the dollar price at the shop's current exchange rate, so the riel total can move slightly between days.</p>
            </>
          ),
        },
        {
          id: "tracking",
          title: "Following your order",
          body: (
            <>
              <p>
                Every order has a timeline in <Link to="/account/orders">your orders</Link>. It moves through these steps, with a note from the shop when
                there's something to add:
              </p>
              <ul>
                <li>
                  <strong>Pending:</strong> we've received it and will confirm it soon.
                </li>
                <li>
                  <strong>Processing:</strong> your books are being packed.
                </li>
                <li>
                  <strong>Shipped:</strong> it's with the courier.
                </li>
                <li>
                  <strong>Delivered:</strong> it's arrived. From here you can review your books or, within {policy.returnWindowDays} days, return printed ones.
                </li>
              </ul>
              <p>
                You can also connect our Telegram Bot in your account settings to receive instant delivery alerts as your package is dispatched.
              </p>
            </>
          ),
        },
        {
          id: "changes",
          title: "Changing or cancelling an order",
          body: (
            <p>
              While an order is still pending you can cancel it yourself: open it in <Link to="/account/orders">your orders</Link> and choose Cancel order.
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
        <section aria-labelledby="areas-title" className="grid gap-4">
          <h2 id="areas-title" className="font-display text-[clamp(1.6rem,2.6vw,2rem)] leading-[1.15]">
            {t.deliveryAreas}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {delivery.areas.map((a) => (
              <li key={a.area} className="grid gap-1 rounded-xl border border-border bg-surface-1 px-4 py-3">
                <span className="font-semibold">{isZh ? a.areaZh : isKm ? a.areaKm : a.area}</span>
                <span className="flex items-baseline justify-between gap-3 text-[15px] text-muted-foreground">
                  <span>{isZh ? a.timeZh : isKm ? a.timeKm : a.time}</span>
                  <span className="font-display text-xl tabular-nums text-foreground">${a.feeUsd}</span>
                </span>
              </li>
            ))}
          </ul>
          <ul className="grid gap-2 text-[15px]">
            <li className="flex items-start gap-2">
              <Truck className="mt-0.5 size-[18px] shrink-0 text-primary" aria-hidden="true" />
              {t.freeDelivery(policy.freeShippingThresholdUsd)}
            </li>
            <li className="flex items-start gap-2">
              <Banknote className="mt-0.5 size-[18px] shrink-0 text-primary" aria-hidden="true" />
              {t.payOnDelivery}
            </li>
          </ul>
        </section>
      }
      sections={sections}
      related={[
        { to: "/returns-policy", label: t.pages.returns },
        { to: "/faq", label: t.pages.faq },
      ]}
    />
  );
}
