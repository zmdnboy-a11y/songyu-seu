import { Disclaimer } from "../components/Ui";

export function About() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <div className="eyebrow">ABOUT</div>
      <h1 className="serif mt-2 text-4xl">关于松遇</h1>
      <div className="mt-8 space-y-5 leading-relaxed text-stone">
        <p>
          松遇希望在东南大学的日常里，留出一种更慢、也更认真的认识方式。先填写一份深度问卷，再自愿报名某一场；截止之后统一运算，把「为什么是你们」写进一封只给你看的结果信。
        </p>
        <p>
          名字里的「松」，取六朝松的意象：在这里长久一点、稳当一点。我们不使用东南大学校标，也不代表学校官方。若文案里偶尔近于「止于至善」，只是对校园气质的敬意，不是官方背书。
        </p>
        <p>
          首期只做东大，不加入其他高校联盟。组织者可以开常规场，也可以为迎新、毕业季加开专场，方便在集市或同学群里把一场活动办起来。
        </p>
        <Disclaimer />
      </div>
    </article>
  );
}

export function Terms() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <div className="eyebrow">USER AGREEMENT</div>
      <h1 className="serif mt-2 text-4xl">用户协议</h1>
      <p className="mt-2 text-sm text-stone">更新日期：2026 年 12 月 4 日（上海时间）</p>
      <div className="mt-8 space-y-4 leading-relaxed text-stone">
        <p>欢迎使用松遇。使用本服务前请阅读本协议。一经注册或登录，即视为你已阅读并同意本协议与《隐私声明》。</p>
        <h2 className="serif text-2xl text-ink">一、我们是谁</h2>
        <p>松遇是由学生团队运营的独立校园项目，面向东南大学在校生、教师与校友提供自愿参加的问卷匹配服务。本站并非东南大学官方网站或官方活动，与东南大学无隶属或授权关系，也不使用学校校标、校名作官方用途。</p>
        <h2 className="serif text-2xl text-ink">二、资格</h2>
        <p>你须年满 18 周岁，并持有我们支持的学校邮箱（默认 @seu.edu.cn，以及校友邮箱 @aa.seu.edu.cn，其他后缀以站点公示为准）。一人仅可注册一个账号。不得冒用他人身份。</p>
        <h2 className="serif text-2xl text-ink">三、服务内容</h2>
        <p>本站提供问卷、场次报名与批量匹配结果信。我们不是婚介机构，不保证任何一场都能匹配成功，也不保证匹配结果导向恋爱、婚姻或任何现实关系。站内聊天、好友等功能不在 1.0 范围内。</p>
        <h2 className="serif text-2xl text-ink">四、你的责任</h2>
        <p>请如实填写问卷与资料，文明与人相处，不得骚扰、欺诈、泄露他人联系方式或从事违法活动。第一次见面请选择公共场所，并把行程告知信任的朋友。如遇不适，请立即离开并使用举报入口。</p>
        <h2 className="serif text-2xl text-ink">五、账号</h2>
        <p>请妥善保管密码。修改密码与注销账号需要邮箱验证码。注销不可恢复；为统计之需，相关记录可能保留匿名形式。</p>
        <h2 className="serif text-2xl text-ink">六、违规处理</h2>
        <p>组织者有权对违规账号进行警告、限制或封禁，并配合处理举报。我们也可能因维护、安全或法律要求中断服务。</p>
        <h2 className="serif text-2xl text-ink">七、其他</h2>
        <p>本协议适用中华人民共和国法律。未尽事宜以隐私声明及站内公示为准。若你不同意本协议，请停止使用并注销账号。</p>
        <Disclaimer />
      </div>
    </article>
  );
}

export function Privacy() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <div className="eyebrow">PRIVACY</div>
      <h1 className="serif mt-2 text-4xl">隐私声明</h1>
      <p className="mt-2 text-sm text-stone">更新日期：2026 年 12 月 4 日（上海时间）</p>
      <div className="mt-8 space-y-4 leading-relaxed text-stone">
        <h2 className="serif text-2xl text-ink">我们收集什么</h2>
        <p>为提供匹配服务，我们收集：学校邮箱与账号信息，你填写的资料（昵称、专业介绍、年级、校区、联系方式），问卷答案与「设为重要」标记，场次报名与结果查看记录，以及你提交的反馈或举报。服务器日志可能包含大致访问时间与技术信息，用于排障与安全。</p>
        <h2 className="serif text-2xl text-ink">我们如何使用</h2>
        <p>用于身份验证、完成匹配、生成结果信、通知揭晓、处理举报与改进服务。匹配运算会用到问卷、重要标记和硬条件（如性别意向、年龄范围）。我们不会出售你的个人数据，也不会用 Cookie 投放第三方广告。</p>
        <h2 className="serif text-2xl text-ink">谁能看到</h2>
        <p>未匹配成功时，其他参与者不能浏览你的资料或联系方式。匹配成功后，对象可以看到昵称、专业介绍、年级、校区、结果说明以及你留下的联系方式（若未填写则默认邮箱）。组织者可以查看场次报名人数、脱敏概览与举报，1.0 不会向组织者展示完整问卷答案或联系方式明细。</p>
        <h2 className="serif text-2xl text-ink">你的权利</h2>
        <p>你可以查阅、更正资料，修改问卷（在场次规则允许的范围内），重置密码，以及注销账号。注销后登录将停止；统计数据可能保留匿名形式。</p>
        <h2 className="serif text-2xl text-ink">保存与安全</h2>
        <p>数据保存在本项目使用的数据库中。我们采取合理措施保护数据，但无法保证绝对安全。上线环境应使用 HTTPS，并将密钥妥善保管。</p>
        <Disclaimer />
      </div>
    </article>
  );
}
