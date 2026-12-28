import { Link } from "react-router-dom";
import { contact, policy, shop } from "@/content/shop";
import { ContentPage } from "@/features/content/ContentPage";
import { LegalNotice } from "@/features/content/LegalNotice";
import { useT } from "@/i18n";

/*
 * /privacy: what the app actually stores and why, in plain language (checked against the
 * API and this frontend on 2026-10-02, approved by the owner 2026-10-06).
 */
export default function PrivacyPage() {
  const { dict, lang } = useT();
  const isKm = lang === "km";
  const isZh = lang === "zh-CN";

  const title = isZh ? "隐私政策" : isKm ? "គោលការណ៍ភាពឯកជន" : "Privacy";
  const documentTitle = isZh ? "隐私政策" : isKm ? "ភាពឯកជន" : "Privacy policy";
  const eyebrow = isZh ? "法律条款" : isKm ? "ផ្លូវច្បាប់" : "Legal";
  const lead = isZh
    ? `了解 ${shop.name} 保存哪些信息、保存原因、谁可以查看，以及你可以自主管理哪些内容。`
    : isKm
      ? `ព័ត៌មានដែល ${shop.name} រក្សាទុកអំពីអ្នក ហេតុផល អ្នកណាអាចមើលឃើញ និងអ្វីដែលអ្នកអាចគ្រប់គ្រងដោយខ្លួនឯងបាន។`
      : `What ${shop.name} keeps about you, why, who sees it, and what you can change yourself.`;

  const sections = isZh
    ? [
        {
          id: "what",
          title: "我们保存哪些信息",
          body: (
            <ul>
              <li>
                <strong>你的账户信息：</strong> 姓名、邮箱地址、手机号（如已添加）以及密码（仅以不可逆哈希存储，绝不明文保存）。
              </li>
              <li>
                <strong>通过 Google、Facebook 或 Telegram 登录：</strong> 仅保存其授权提供的姓名、邮箱或关联编号（及 Telegram Chat ID 用于订单通知）；我们绝不会获取你的第三方密码、通讯录或动态。
              </li>
              <li>
                <strong>收货地址：</strong> 你保存的每个收货地址的收件人姓名、联系电话与详细地址。
              </li>
              <li>
                <strong>订单与退货记录：</strong> 所购图书、金额、收货地址、状态变更记录，以及你提交的取消或退货原因。
              </li>
              <li>
                <strong>你的购物车、收藏夹与评价记录。</strong>
              </li>
            </ul>
          ),
        },
        {
          id: "why",
          title: "为什么保存这些信息",
          body: (
            <ul>
              <li>用于处理、配送和跟进你的订单、退货与退款。</li>
              <li>用于发送注册验证及密码重置验证码；除非你主动订阅邮件通知，否则我们不会发送营销邮件。</li>
              <li>在你主动绑定 Telegram 机器人后，发送实时配送通知。</li>
              <li>在图书页展示你为已购图书发表的评价。</li>
              <li>保护账户安全（例如限制连续输错密码或验证码的次数）。</li>
            </ul>
          ),
        },
        {
          id: "who",
          title: "谁可以看到这些信息",
          body: (
            <>
              <ul>
                <li>
                  <strong>我们的工作人员：</strong> 用于备货、审核退货和管理评价，所有后台操作均记录在审计日志中。
                </li>
                <li>
                  <strong>配送员：</strong> 仅查看送货所需的收件人姓名、联系电话和收货地址。
                </li>
                <li>
                  <strong>其他访客：</strong> 仅在图书评价中看到你的简称（例如“Dara K.”），不会显示你的邮箱或完整姓名。
                </li>
                <li>
                  <strong>托管服务商：</strong> 仅为 Bookly 安全存储数据，不得用于其他任何用途。
                </li>
                <li>
                  <strong>Cloudflare：</strong> 在登录、注册和重置密码表单中提供人机安全验证，仅检查 IP 和浏览器信息，不读取表单内容。
                </li>
              </ul>
              <p>我们绝不出售你的个人数据，也不会将其共享给广告商。</p>
            </>
          ),
        },
        {
          id: "browser",
          title: "浏览器本地存储",
          body: (
            <>
              <p>Bookly 不使用广告或追踪类 Cookie，仅在你的设备上保存网站正常运行所需的少量数据：</p>
              <ul>
                <li>登录会话状态（退出登录后即清除）；</li>
                <li>你选择的语言、货币（美元/瑞尔）与浅色/深色外观；</li>
                <li>最近浏览的图书记录（仅保存在当前设备）；</li>
                <li>标签页打开期间的临时状态（如已输入的优惠码或密码重置邮箱）。</li>
              </ul>
              <p>
                我们使用 Vercel Web Analytics 统计页面访问量，该工具不使用 Cookie 且无法识别个人身份，仅记录不含查询参数的页面路径、国家/地区及设备类型（后台页面不计入统计）。
              </p>
              <p>当系统发生技术故障时，会向错误监控服务发送不含姓名、邮箱、地址或输入内容的匿名故障报告，以便我们修复问题。</p>
            </>
          ),
        },
        {
          id: "control",
          title: "你可以自主管理的内容",
          body: (
            <p>
              在<Link to="/account">我的账户</Link>中，你可以随时修改姓名、手机号、密码、收货地址、Telegram 通知偏好，或编辑/删除你的评价，也可以导出个人数据。
            </p>
          ),
        },
        {
          id: "delete",
          title: `注销账户与数据删除（${policy.accountEraseDays} 天）`,
          body: (
            <>
              <p>你可以随时申请注销账户及删除相关数据：</p>
              <ol>
                <li>
                  登录账户并前往<Link to="/account/security">账户 → 登录与安全</Link>，选择<strong>注销我的账户</strong>并验证身份（须等待配送中的订单及处理中的退货完成）。
                </li>
                <li>
                  提交后，所有设备会立即退出登录，评价、收藏夹和购物车会立即清除；姓名、邮箱、手机号和收货地址将在 {policy.accountEraseDays} 天后永久删除。
                </li>
                <li>法律要求保留的订单记录将在去除个人身份信息后按规定留存。</li>
              </ol>
            </>
          ),
        },
        {
          id: "contact",
          title: "如有疑问",
          body: (
            <p>
              如对个人数据有任何疑问，请通过<Link to="/contact">联系我们</Link>页面或 Telegram（{contact.telegram}）与我们联系。
            </p>
          ),
        },
      ]
    : isKm
    ? [
        {
          id: "what",
          title: "ព័ត៌មានដែលយើងរក្សាទុក",
          body: (
            <ul>
              <li>
                <strong>គណនីរបស់អ្នក:</strong> ឈ្មោះ អាសយដ្ឋានអ៊ីមែល លេខទូរស័ព្ទ (ប្រសិនបើអ្នកបានបន្ថែម) និងពាក្យសម្ងាត់របស់អ្នក (ត្រូវបានបំប្លែងជាកូដសម្ងាត់ hashing ដែលមិនអាចអានវិញបានឡើយ)។
              </li>
              <li>
                <strong>ប្រសិនបើអ្នកចូលតាមរយៈ Google, Facebook ឬ Telegram:</strong> ឈ្មោះ និងអ៊ីមែលដែលពួកគេចែករំលែក ឬលេខសម្គាល់គណនី Telegram (Chat ID សម្រាប់ការជូនដំណឹងការបញ្ជាទិញ)។ យើងមិនដែលដឹងពាក្យសម្ងាត់ បញ្ជីទំនាក់ទំនង ឬការបង្ហោះរបស់អ្នកនៅលើបណ្តាញសង្គមទាំងនោះឡើយ។
              </li>
              <li>
                <strong>អាសយដ្ឋានដឹកជញ្ជូន:</strong> ឈ្មោះអ្នកទទួល លេខទូរស័ព្ទ និងអាសយដ្ឋានសម្រាប់រាល់អាសយដ្ឋានដែលអ្នកបានរក្សាទុក។
              </li>
              <li>
                <strong>ការបញ្ជាទិញ និងការប្តូរទំនិញ:</strong> មុខទំនិញដែលបានទិញ តម្លៃ អាសយដ្ឋានដឹកជញ្ជូនដែលបានប្រើប្រាស់ និងប្រវត្តិស្ថានភាពនៃការបញ្ជាទិញ។
              </li>
              <li>
                <strong>កន្ត្រកទំនិញ បញ្ជីសៀវភៅចង់បាន និងការវាយតម្លៃរបស់អ្នក។</strong>
              </li>
            </ul>
          ),
        },
        {
          id: "why",
          title: "ហេតុផលដែលយើងរក្សាទុកព័ត៌មាន",
          body: (
            <ul>
              <li>ដើម្បីទទួល រៀបចំ ដឹកជញ្ជូន និងតាមដានការបញ្ជាទិញ ការប្តូរទំនិញ និងការសងប្រាក់វិញ។</li>
              <li>ដើម្បីផ្ញើលេខកូដផ្ទៀងផ្ទាត់ពេលចុះឈ្មោះ និងពេលកំណត់ពាក្យសម្ងាត់ឡើងវិញ។</li>
              <li>ដើម្បីផ្ញើការជូនដំណឹងអំពីស្ថានភាពការបញ្ជាទិញតាម Telegram ប្រសិនបើអ្នកបានបើកដំណើរការ។</li>
              <li>ដើម្បីបង្ហាញការវាយតម្លៃរបស់អ្នកលើសៀវភៅដែលអ្នកបានទិញ។</li>
              <li>ដើម្បីការពារសុវត្ថិភាពគណនី ដូចជាការកំណត់ចំនួនដងនៃការបញ្ចូលពាក្យសម្ងាត់ ឬកូដខុស។</li>
            </ul>
          ),
        },
        {
          id: "who",
          title: "អ្នកដែលអាចមើលឃើញព័ត៌មាន",
          body: (
            <>
              <ul>
                <li>
                  <strong>បុគ្គលិករបស់យើង:</strong> ដើម្បីរៀបចំការបញ្ជាទិញ ឆ្លើយតបសំណើប្តូរទំនិញ និងសម្របសម្រួលការវាយតម្លៃ។ រាល់សកម្មភាពរបស់បុគ្គលិកត្រូវបានកត់ត្រាក្នុង Audit log។
                </li>
                <li>
                  <strong>អ្នកដឹកជញ្ជូន:</strong> ឃើញតែឈ្មោះអ្នកទទួល លេខទូរស័ព្ទ និងអាសយដ្ឋានសម្រាប់ដឹកជញ្ជូនប៉ុណ្ណោះ។
                </li>
                <li>
                  <strong>អ្នកទស្សនាទូទៅ:</strong> ឃើញការវាយតម្លៃរបស់អ្នកជាមួយនឹងឈ្មោះកាត់ (ឧទាហរណ៍ “Dara K.”) ដោយមិនបង្ហាញអ៊ីមែល ឬឈ្មោះពេញរបស់អ្នកឡើយ។
                </li>
                <li>
                  <strong>ក្រុមហ៊ុនផ្តល់សេវាបច្ចេកវិទ្យា:</strong> ក្រុមហ៊ុន Hosting រក្សាទុកទិន្នន័យសម្រាប់យើងដោយសុវត្ថិភាព និងមិនអាចយកទៅប្រើប្រាស់ក្នុងគោលបំណងផ្សេងបានឡើយ។
                </li>
                <li>
                  <strong>Cloudflare:</strong> ត្រួតពិនិត្យសុវត្ថិភាពទប់ស្កាត់ Bot ដោយមិនអាចអានខ្លឹមសារដែលអ្នកបានវាយបញ្ចូលឡើយ។
                </li>
              </ul>
              <p>យើងមិនដែលលក់ទិន្នន័យរបស់អ្នក ឬចែករំលែកទៅកាន់ក្រុមហ៊ុនផ្សាយពាណិជ្ជកម្មឡើយ។</p>
            </>
          ),
        },
        {
          id: "browser",
          title: "ទិន្នន័យដែលរក្សាទុកក្នុងកម្មវិធីរុករក (Browser)",
          body: (
            <>
              <p>Bookly មិនប្រើខូគី (cookies) សម្រាប់ការផ្សាយពាណិជ្ជកម្ម ឬតាមដានអ្នកឡើយ។ យើងរក្សាទុកតែទិន្នន័យចាំបាច់មួយចំនួននៅលើឧបករណ៍របស់អ្នក ដើម្បីឱ្យគេហទំព័រដំណើរការបានល្អ៖</p>
              <ul>
                <li>ស្ថានភាពចូលគណនីរបស់អ្នក (ការចាកចេញនឹងលុបទិន្នន័យនេះ)</li>
                <li>ជម្រើសរូបិយប័ណ្ណ (ដុល្លារ/រៀល) និងផ្ទៃពណ៌ (ភ្លឺ/ងងឹត)</li>
                <li>សៀវភៅដែលអ្នកបានមើលថ្មីៗ (បង្ហាញតែនៅលើឧបករណ៍របស់អ្នកប៉ុណ្ណោះ)</li>
              </ul>
              <p>
                ដើម្បីដឹងថាទំព័រណាមានអ្នកចូលមើលច្រើន យើងប្រើ Vercel Web Analytics សម្រាប់រាប់ចំនួនការចូលមើល។ សេវានេះមិនប្រើខូគី (cookies) និងមិនអាចកំណត់អត្តសញ្ញាណរបស់អ្នកបានឡើយ ដោយគ្រាន់តែកត់ត្រាទំព័រដែលបានចូលមើល (មិនរាប់បញ្ចូលផ្នែកបន្ទាប់ពីសញ្ញា &quot;?&quot; ក្នុងអាសយដ្ឋានគេហទំព័រ) ប្រទេស និងប្រភេទឧបករណ៍របស់អ្នកប៉ុណ្ណោះ។ ទំព័រសម្រាប់បុគ្គលិកមិនត្រូវបានរាប់បញ្ចូលឡើយ។
              </p>
              <p>
                នៅពេលមានបញ្ហាបច្ចេកទេសកើតឡើង ប្រព័ន្ធនឹងផ្ញើរបាយការណ៍កំហុសទៅកាន់សេវាត្រួតពិនិត្យបញ្ហា ដើម្បីឱ្យយើងអាចជួសជុលបាន។ របាយការណ៍នេះមិនរួមបញ្ចូលឈ្មោះ អ៊ីមែល អាសយដ្ឋាន ឬព័ត៌មានដែលអ្នកបានវាយបញ្ចូលឡើយ។
              </p>
            </>
          ),
        },
        {
          id: "control",
          title: "អ្វីដែលអ្នកអាចកែប្រែដោយខ្លួនឯង",
          body: (
            <p>
              នៅក្នុង <Link to="/account">គណនីរបស់អ្នក</Link> អ្នកអាចផ្លាស់ប្តូរឈ្មោះ លេខទូរស័ព្ទ ពាក្យសម្ងាត់ និងអាសយដ្ឋាន ព្រមទាំងគ្រប់គ្រងការជូនដំណឹងតាម Telegram ឬលុបការវាយតម្លៃរបស់អ្នកបានគ្រប់ពេល។
            </p>
          ),
        },
        {
          id: "delete",
          title: "ការលុបគណនី និងទិន្នន័យ (៣០ ថ្ងៃ)",
          body: (
            <>
              <p>អ្នកអាចលុបគណនីរបស់អ្នក និងទិន្នន័យដែលពាក់ព័ន្ធបានគ្រប់ពេល៖</p>
              <ol>
                <li>
                  ចូលគណនី ហើយបើក <Link to="/account/security">គណនី → សុវត្ថិភាព</Link> រួចជ្រើសរើស <strong>លុបគណនីរបស់ខ្ញុំ</strong>។ បញ្ជាក់ពាក្យសម្ងាត់របស់អ្នក ឬផ្ទៀងផ្ទាត់ជាមួយ Google/Facebook។ ការបញ្ជាទិញដែលកំពុងដឹកជញ្ជូនត្រូវតែបញ្ចប់ជាមុនសិន។
                </li>
                <li>
                  គណនីរបស់អ្នកនឹងត្រូវបានចាកចេញពីគ្រប់ឧបករណ៍ទាំងអស់ ហើយការវាយតម្លៃ បញ្ជីសៀវភៅចង់បាន និងកន្ត្រកទំនិញនឹងត្រូវដកចេញភ្លាមៗ។ ឈ្មោះ អ៊ីមែល លេខទូរស័ព្ទ និងអាសយដ្ឋានរបស់អ្នកនឹងត្រូវបានលុបចោលជាអចិន្ត្រៃយ៍បន្ទាប់ពីរយៈពេល {policy.accountEraseDays} ថ្ងៃ។
                </li>
                <li>កំណត់ត្រាការបញ្ជាទិញដែលច្បាប់តម្រូវឱ្យរក្សាទុក នឹងនៅតែរក្សាទុកដោយគ្មានព័ត៌មានផ្ទាល់ខ្លួនរបស់អ្នកភ្ជាប់ជាមួយឡើយ។</li>
              </ol>
            </>
          ),
        },
        {
          id: "contact",
          title: "សំណួរផ្សេងៗ",
          body: (
            <p>
              ប្រសិនបើអ្នកមានសំណួរអំពីទិន្នន័យផ្ទាល់ខ្លួន សូមទាក់ទងមកយើងខ្ញុំតាមរយៈ <Link to="/contact">ទំព័រទំនាក់ទំនង</Link> ឬ Telegram ({contact.telegram})។
            </p>
          ),
        },
      ]
    : [
        {
          id: "what",
          title: "What we keep",
          body: (
            <ul>
              <li>
                <strong>Your account:</strong> your name, email address, phone number if you add one, and your password (stored only as a one-way hash,
                never readable).
              </li>
              <li>
                <strong>If you sign in with Google or Facebook:</strong> the name and email address they share with us and an account number that links
                them to your Bookly account. Never your password there, your contacts or your posts.
              </li>
              <li>
                <strong>If you connect Telegram:</strong> your Telegram chat ID and delivery notification preferences, so we can dispatch real-time shipping updates.
              </li>
              <li>
                <strong>Delivery addresses:</strong> the recipient's name, phone number and address for each address you save.
              </li>
              <li>
                <strong>Orders and returns:</strong> what you ordered, the prices and totals, the delivery address used, each change of status, and any
                reason you give when you cancel or return something.
              </li>
              <li>
                <strong>Your cart, wishlist and reviews.</strong>
              </li>
            </ul>
          ),
        },
        {
          id: "why",
          title: "Why we keep it",
          body: (
            <ul>
              <li>To take, deliver and follow up your orders, returns and refunds.</li>
              <li>To email you sign-up and password-reset codes. We don't send marketing email unless you subscribe to our newsletter.</li>
              <li>To dispatch real-time Telegram delivery notifications if you have connected your bot.</li>
              <li>To show your reviews on books you've bought.</li>
              <li>To keep accounts safe, for example by limiting repeated wrong codes and passwords.</li>
            </ul>
          ),
        },
        {
          id: "who",
          title: "Who sees it",
          body: (
            <>
              <ul>
                <li>
                  <strong>Our staff,</strong> to prepare orders, answer returns and look after reviews. Changes staff make are logged in an audit trail.
                </li>
                <li>
                  <strong>The courier</strong> delivering your order sees the recipient's name, phone number and address.
                </li>
                <li>
                  <strong>Other visitors</strong> see your reviews with a short form of your name (for example "Dara K."), never your email or full name.
                </li>
                <li>
                  <strong>The companies that host Bookly</strong> store the data for us and can't use it for anything else.
                </li>
                <li>
                  <strong>Cloudflare</strong> checks the sign-in, sign-up and password forms for bots. For that check it sees your IP address and
                  browser details, not what you type.
                </li>
              </ul>
              <p>We don't sell your data or share it with advertisers.</p>
            </>
          ),
        },
        {
          id: "browser",
          title: "What's stored in your browser",
          body: (
            <>
              <p>Bookly doesn't use cookies for advertising or tracking. It keeps a few things on your device so the site works:</p>
              <ul>
                <li>Your sign-in, so you stay signed in. Signing out removes it.</li>
                <li>Your choice of currency and light or dark theme.</li>
                <li>The books you've looked at recently, shown back to you on this device only.</li>
                <li>While a tab is open: a coupon you've applied, and your email during a password reset.</li>
              </ul>
              <p>
                To see which pages are popular, we count visits with Vercel Web Analytics. It uses no cookies and doesn't identify you: it records the
                page (without anything after the "?" in the address), your country and your type of device. Staff pages aren't counted.
              </p>
            </>
          ),
        },
        {
          id: "errors",
          title: "Error reports",
          body: (
            <p>
              When something breaks on our servers, an error report is sent to our error-monitoring service so we can fix it. It includes your account
              number if you were signed in, but not your name, email, address, IP address or anything you typed. When something breaks in your browser,
              a report with the error, the page and your browser details is sent the same way, without your account details.
            </p>
          ),
        },
        {
          id: "control",
          title: "What you can change",
          body: (
            <>
              <p>
                In <Link to="/account">your account</Link> you can change your name, phone, password, Telegram updates, and addresses, and edit or delete your reviews.
              </p>
              <p>
                You can close your account yourself in <Link to="/account/security">Account → Sign-in &amp; security</Link>. To change your email address or get
                a copy of your data, <Link to="/contact">contact us</Link> from the email on your account. We keep order records the law requires us to keep.
              </p>
            </>
          ),
        },
        {
          id: "delete",
          title: "Deleting your account and data",
          body: (
            <>
              <p>You can delete your account and the data that goes with it at any time, including if you signed in with Google or Facebook:</p>
              <ol>
                <li>
                  Sign in and open <Link to="/account/security">Account → Sign-in &amp; security</Link>, then <strong>Delete my account</strong>. Confirm with your
                  password, or with Google or Facebook if you signed up with them. Orders on their way and open returns need to finish first.
                </li>
                <li>
                  You're signed out everywhere and your reviews, wishlist and cart are removed at once. Your name, email, phone number and addresses are erased
                  {policy.accountEraseDays} days later.
                </li>
                <li>Order records the law requires us to keep stay, without your personal details attached.</li>
              </ol>
              <p>
                Can't sign in? Message us on Telegram ({contact.telegram}) or email <a href={`mailto:${contact.email}`}>{contact.email}</a> and we'll do it for you
                once we've confirmed it's you.
              </p>
            </>
          ),
        },
        {
          id: "contact",
          title: "Questions",
          body: (
            <p>
              Ask us anything about your data through the <Link to="/contact">contact page</Link>. If this policy changes, we'll update the date at the top.
            </p>
          ),
        },
      ];

  return (
    <ContentPage
      title={title}
      documentTitle={documentTitle}
      eyebrow={eyebrow}
      lead={lead}
      numbered
      notice={<LegalNotice />}
      sections={sections}
      related={[
        { to: "/terms", label: dict.infoPages.pages.terms },
      ]}
    />
  );
}
