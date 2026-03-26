import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";
import path from "path";

// 允许在 server 目录手动运行 seed 时，读取 server/.env 与根目录 .env
dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), "../.env") });

const prisma = new PrismaClient();

type SeedQuestion = {
  title: string;
  content: string;
  difficulty: "easy" | "medium" | "hard";
  category: "embedded" | "circuit" | "mixed";
  answerType: "single_choice" | "multi_choice";
  answer: string;
  options: string[];
};

const baseQuestions: SeedQuestion[] = [
  {
    title: "中断服务函数中的最佳实践",
    content: "在 MCU 的 ISR 中，哪种处理方式最推荐？",
    difficulty: "easy",
    category: "embedded",
    answerType: "single_choice",
    answer: "1",
    options: ["在 ISR 内完成全部业务逻辑", "ISR 只做最小处理并通知任务", "在 ISR 中频繁打印日志", "ISR 中执行阻塞延时"]
  },
  {
    title: "寄存器位操作策略",
    content: "修改寄存器局部位时，最稳妥的写法是？",
    difficulty: "medium",
    category: "embedded",
    answerType: "single_choice",
    answer: "2",
    options: ["直接写入 0xFFFF", "先清零所有相关外设", "先读后改再写", "延时后重复写入"]
  },
  {
    title: "RTOS 任务优先级反转",
    content: "RTOS 中缓解优先级反转的常见机制是？",
    difficulty: "hard",
    category: "embedded",
    answerType: "single_choice",
    answer: "0",
    options: ["优先级继承", "降低所有任务优先级", "固定轮询", "关闭中断"]
  },
  {
    title: "动态内存风险识别",
    content: "频繁动态分配内存可能带来哪些风险？",
    difficulty: "easy",
    category: "embedded",
    answerType: "multi_choice",
    answer: "[0,2,3]",
    options: ["内存碎片", "主频自动提升", "分配失败时序不可预测", "实时性抖动"]
  },
  {
    title: "volatile 的作用",
    content: "在访问外设寄存器时使用 volatile 的主要目的是？",
    difficulty: "medium",
    category: "embedded",
    answerType: "single_choice",
    answer: "3",
    options: ["提高代码可读性", "缩小二进制体积", "让变量变成原子操作", "避免编译器省略必要读写"]
  },
  {
    title: "SPI 与 I2C 对比",
    content: "关于 SPI 与 I2C，哪项描述最准确？",
    difficulty: "hard",
    category: "embedded",
    answerType: "single_choice",
    answer: "1",
    options: ["I2C 必然比 SPI 快", "I2C 依赖地址，SPI 常见无统一地址机制", "SPI 只能半双工", "I2C 不能多主"]
  },
  {
    title: "MCU 启动流程",
    content: "从复位到 main 前，通常会先完成哪项初始化？",
    difficulty: "easy",
    category: "embedded",
    answerType: "single_choice",
    answer: "2",
    options: ["初始化文件系统", "建立网络连接", "初始化 .data/.bss 与栈", "创建全部业务线程"]
  },
  {
    title: "UART 波特率配置",
    content: "若串口通信乱码，首先应优先核对什么？",
    difficulty: "easy",
    category: "embedded",
    answerType: "single_choice",
    answer: "0",
    options: ["双方波特率和帧格式一致性", "芯片封装颜色", "程序注释语言", "GPIO 默认上拉状态"]
  },
  {
    title: "看门狗设计",
    content: "启用看门狗后，最合理的喂狗策略是？",
    difficulty: "medium",
    category: "embedded",
    answerType: "single_choice",
    answer: "2",
    options: ["在 while(1) 每次循环都喂狗", "在中断入口立即喂狗", "在关键任务健康运行点喂狗", "禁用超时功能"]
  },
  {
    title: "DMA 的核心价值",
    content: "DMA 在嵌入式系统中的主要作用是？",
    difficulty: "medium",
    category: "embedded",
    answerType: "single_choice",
    answer: "1",
    options: ["提升 GPIO 驱动电流", "减少 CPU 参与的数据搬运", "提高晶振频率", "替代中断控制器"]
  },
  {
    title: "欧姆定律计算",
    content: "当 R=10Ω 且 I=2A 时，V 等于？",
    difficulty: "easy",
    category: "circuit",
    answerType: "single_choice",
    answer: "3",
    options: ["5V", "10V", "15V", "20V"]
  },
  {
    title: "KCL 定律",
    content: "对电路节点应用 KCL，正确关系是？",
    difficulty: "easy",
    category: "circuit",
    answerType: "single_choice",
    answer: "0",
    options: ["流入与流出电流代数和为 0", "流入电流总大于流出", "仅适用交流", "仅适用串联电路"]
  },
  {
    title: "KVL 定律",
    content: "对任一闭合回路应用 KVL，正确结论是？",
    difficulty: "medium",
    category: "circuit",
    answerType: "single_choice",
    answer: "2",
    options: ["电流代数和为 0", "功率代数和为 0", "电压代数和为 0", "电阻代数和为 0"]
  },
  {
    title: "二极管正向导通",
    content: "硅二极管正向导通时压降通常接近？",
    difficulty: "easy",
    category: "circuit",
    answerType: "single_choice",
    answer: "1",
    options: ["0.1V", "0.6V 到 0.7V", "1.8V", "5V"]
  },
  {
    title: "RC 时间常数",
    content: "关于一阶 RC 电路时间常数 tau，下列哪些说法正确？",
    difficulty: "medium",
    category: "circuit",
    answerType: "multi_choice",
    answer: "[0,1,3]",
    options: ["tau 越大，响应越慢", "约 5tau 后可近似稳定", "tau 与频率成正比", "截止频率与 tau 成反比"]
  },
  {
    title: "理想运放特性",
    content: "理想运放在线性区常用近似包括哪些？",
    difficulty: "medium",
    category: "circuit",
    answerType: "multi_choice",
    answer: "[0,2]",
    options: ["输入端电流近似为 0", "输出阻抗无限大", "两输入端电压近似相等", "开环增益近似为 0"]
  },
  {
    title: "有源滤波器优势",
    content: "相较无源滤波器，有源滤波器常见优势是？",
    difficulty: "hard",
    category: "circuit",
    answerType: "single_choice",
    answer: "2",
    options: ["不需要供电", "只能做低通", "可提供增益且输入阻抗较高", "绝对稳定无噪声"]
  },
  {
    title: "功率与能量关系",
    content: "下列哪些表达是正确的？",
    difficulty: "easy",
    category: "circuit",
    answerType: "multi_choice",
    answer: "[0,2]",
    options: ["P = U * I", "纯电阻只产生无功功率", "W = P * t", "电压越高功率一定越小"]
  },
  {
    title: "分压电路计算",
    content: "两个电阻串联分压中，若 R1=R2，输出取中点，输出电压约为输入的？",
    difficulty: "easy",
    category: "circuit",
    answerType: "single_choice",
    answer: "1",
    options: ["1/3", "1/2", "2/3", "与电阻无关"]
  },
  {
    title: "RLC 谐振",
    content: "串联 RLC 在谐振点的主要特征是？",
    difficulty: "hard",
    category: "circuit",
    answerType: "single_choice",
    answer: "0",
    options: ["感抗与容抗相等，阻抗最小", "阻抗最大，电流最小", "相位始终超前 90 度", "仅电压谐振不影响电流"]
  },
  {
    title: "ADC 采样与抗混叠",
    content: "MCU + ADC 链路前加入低通滤波器的主要原因是？",
    difficulty: "hard",
    category: "mixed",
    answerType: "single_choice",
    answer: "3",
    options: ["减小 PCB 面积", "提升 UART 速度", "减少量化位数需求", "抑制高频分量导致的混叠"]
  },
  {
    title: "PWM 与 RC 滤波",
    content: "使用 PWM + RC 生成近似模拟电压时，哪些做法有助于减小纹波？",
    difficulty: "medium",
    category: "mixed",
    answerType: "multi_choice",
    answer: "[0,1,3]",
    options: ["提高 PWM 频率", "合理增大 RC 时间常数", "降低定时器分辨率", "根据响应速度折中选择滤波参数"]
  },
  {
    title: "采样定理",
    content: "为降低混叠风险，采样频率应满足哪条原则？",
    difficulty: "medium",
    category: "mixed",
    answerType: "single_choice",
    answer: "2",
    options: ["小于信号最高频率", "等于信号最高频率", "不低于最高频率两倍并结合滤波", "只要是整数倍即可"]
  },
  {
    title: "数字地与模拟地布局",
    content: "混合信号板上数字地与模拟地处理的合理原则是？",
    difficulty: "hard",
    category: "mixed",
    answerType: "single_choice",
    answer: "1",
    options: ["完全分离且永不连接", "控制回流路径并在合适点单点连接", "将模拟地接到外壳悬空", "所有地线随机铺铜"]
  },
  {
    title: "传感器信号调理",
    content: "传感器接入 MCU 前常见的信号调理措施有哪些？",
    difficulty: "medium",
    category: "mixed",
    answerType: "multi_choice",
    answer: "[0,2,3]",
    options: ["滤波", "随机插值", "放大或电平转换", "限幅与保护"]
  }
];

const questions: SeedQuestion[] = Array.from({ length: 100 }, (_, index) => {
  const template = baseQuestions[index % baseQuestions.length];
  const setNo = Math.floor(index / baseQuestions.length) + 1;

  return {
    ...template,
    title: `${template.title}（第${setNo}套）`
  };
});

async function main() {
  await prisma.question.deleteMany();

  await prisma.question.createMany({
    data: questions.map((question) => ({
      title: question.title,
      content: question.content,
      difficulty: question.difficulty,
      category: question.category,
      answer: question.answer,
      answerType: question.answerType,
      options: question.options
    }))
  });

  // eslint-disable-next-line no-console
  console.log(`Seeded ${questions.length} questions.`);
}

main()
  .catch((error) => {
    // eslint-disable-next-line no-console
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
