# -*- coding: utf-8 -*-
"""生成《反应 · Reaction Theater》课程作业 Word 文档"""
import os
import re
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
SHOTS = os.path.join(BASE, "screenshots")
OUT = os.path.join(BASE, "反应-化学反应可视化-需求分析与设计方案.docx")

NAVY = RGBColor(0x1F, 0x38, 0x64)
BLUE = RGBColor(0x2E, 0x54, 0x96)
GRAY = RGBColor(0x59, 0x59, 0x59)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)

stats = {"cover": 0, "q1": 0, "q2": 0}
current = "cover"


def cjk(s):
    return len(re.findall(r"[\u4e00-\u9fff]", s or ""))


def set_run_font(run, ea="宋体", size=11, bold=False, color=None, latin="Times New Roman"):
    run.font.name = latin
    rPr = run._element.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.append(rFonts)
    rFonts.set(qn("w:ascii"), latin)
    rFonts.set(qn("w:hAnsi"), latin)
    rFonts.set(qn("w:eastAsia"), ea)
    run.font.size = Pt(size)
    run.bold = bold
    if color is not None:
        run.font.color.rgb = color


def shade(cell, hex_color):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_color)
    tcPr.append(shd)


def cell_margins(table, top=60, bottom=60, left=90, right=90):
    tblPr = table._tbl.tblPr
    mar = OxmlElement("w:tblCellMar")
    for name, val in (("top", top), ("left", left), ("bottom", bottom), ("right", right)):
        el = OxmlElement("w:" + name)
        el.set(qn("w:w"), str(val))
        el.set(qn("w:type"), "dxa")
        mar.append(el)
    tblPr.append(mar)


def body(text, indent=True, size=11, space_after=6):
    global stats
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.line_spacing = 1.5
    pf.space_after = Pt(space_after)
    pf.space_before = Pt(0)
    if indent:
        pf.first_line_indent = Cm(0.74)
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run(text)
    set_run_font(r, "宋体", size)
    stats[current] += cjk(text)
    return p


def bullet(text):
    global stats
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.left_indent = Cm(0.74)
    pf.first_line_indent = Cm(-0.37)
    pf.line_spacing = 1.5
    pf.space_after = Pt(3)
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("• " + text)
    set_run_font(r, "宋体", 11)
    stats[current] += cjk(text)


def numlist(items):
    global stats
    for i, text in enumerate(items, 1):
        p = doc.add_paragraph()
        pf = p.paragraph_format
        pf.left_indent = Cm(0.9)
        pf.first_line_indent = Cm(-0.55)
        pf.line_spacing = 1.5
        pf.space_after = Pt(3)
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run("%d. " % i + text)
        set_run_font(r, "宋体", 11)
        stats[current] += cjk(text)


def heading(text, level=1):
    p = doc.add_paragraph(style="Heading %d" % level)
    pf = p.paragraph_format
    pf.space_before = Pt(20 if level == 1 else 13)
    pf.space_after = Pt(9 if level == 1 else 6)
    pf.keep_with_next = True
    size = 16 if level == 1 else (13 if level == 2 else 11.5)
    color = NAVY if level == 1 else (BLUE if level == 2 else RGBColor(0x33, 0x33, 0x33))
    r = p.add_run(text)
    set_run_font(r, "微软雅黑", size, True, color, latin="Arial")
    if level == 1:
        pPr = p._p.get_or_add_pPr()
        pBdr = OxmlElement("w:pBdr")
        bottom = OxmlElement("w:bottom")
        bottom.set(qn("w:val"), "single")
        bottom.set(qn("w:sz"), "10")
        bottom.set(qn("w:space"), "4")
        bottom.set(qn("w:color"), "1F3864")
        pBdr.append(bottom)
        pPr.append(pBdr)
    return p


def caption(text, above=False):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(4 if above else 3)
    p.paragraph_format.space_after = Pt(3 if above else 8)
    p.paragraph_format.keep_with_next = bool(above)
    r = p.add_run(text)
    set_run_font(r, "宋体", 9, False, GRAY)


def no_borders(table):
    tblPr = table._tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        el = OxmlElement("w:" + edge)
        el.set(qn("w:val"), "nil")
        borders.append(el)
    tblPr.append(borders)


def table(headers, rows, widths, cap=None, first_col_bold=False, size=9.5):
    if cap:
        caption(cap, above=True)
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    cell_margins(t)
    hdr = t.rows[0].cells
    for i, h in enumerate(headers):
        hdr[i].text = ""
        p = hdr[i].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(h)
        set_run_font(r, "微软雅黑", size, True, WHITE, latin="Arial")
        shade(hdr[i], "1F3864")
    for ri, row in enumerate(rows):
        cells = t.add_row().cells
        for i, v in enumerate(row):
            cells[i].text = ""
            p = cells[i].paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.15
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT if i > 0 else WD_ALIGN_PARAGRAPH.CENTER
            r = p.add_run(str(v))
            set_run_font(r, "宋体", size, bool(first_col_bold and i == 0))
            if ri % 2 == 1:
                shade(cells[i], "F2F5FA")
    for row in t.rows:
        for i, c in enumerate(row.cells):
            c.width = Cm(widths[i])
    trPr = t.rows[0]._tr.get_or_add_trPr()
    th = OxmlElement("w:tblHeader")
    th.set(qn("w:val"), "true")
    trPr.append(th)
    for row in t.rows:
        trPr = row._tr.get_or_add_trPr()
        cs = OxmlElement("w:cantSplit")
        cs.set(qn("w:val"), "true")
        trPr.append(cs)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


def code_block(lines):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.left_indent = Cm(0.5)
    pf.right_indent = Cm(0.5)
    pf.space_before = Pt(6)
    pf.space_after = Pt(10)
    pf.line_spacing = 1.15
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    pPr = p._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), "F4F6F9")
    pPr.append(shd)
    pBdr = OxmlElement("w:pBdr")
    for side in ("top", "left", "bottom", "right"):
        el = OxmlElement("w:" + side)
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), "4")
        el.set(qn("w:space"), "4")
        el.set(qn("w:color"), "D8DEE9")
        pBdr.append(el)
    pPr.append(pBdr)
    for i, line in enumerate(lines):
        r = p.add_run(line)
        set_run_font(r, "宋体", 8.8, False, RGBColor(0x33, 0x33, 0x33), latin="Consolas")
        if i < len(lines) - 1:
            r.add_break()
    return p


def picture(name, width_cm, cap):
    path = os.path.join(SHOTS, name)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(path, width=Cm(width_cm))
    caption(cap)


def add_page_number(paragraph):
    r1 = paragraph.add_run("第 ")
    set_run_font(r1, "宋体", 9, False, GRAY)
    run = paragraph.add_run()
    fld1 = OxmlElement("w:fldChar")
    fld1.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = "PAGE"
    fld2 = OxmlElement("w:fldChar")
    fld2.set(qn("w:fldCharType"), "end")
    run._r.append(fld1)
    run._r.append(instr)
    run._r.append(fld2)
    r2 = paragraph.add_run(" 页")
    set_run_font(r2, "宋体", 9, False, GRAY)


# ============================== 文档初始化 ==============================
doc = Document()
sec = doc.sections[0]
sec.page_width = Cm(21.0)
sec.page_height = Cm(29.7)
sec.top_margin = Cm(2.4)
sec.bottom_margin = Cm(2.3)
sec.left_margin = Cm(2.6)
sec.right_margin = Cm(2.6)
sec.different_first_page_header_footer = True

normal = doc.styles["Normal"]
normal.font.name = "Times New Roman"
normal.font.size = Pt(11)
normal.element.get_or_add_rPr()
normal.element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")

# 页眉
header = sec.header
hp = header.paragraphs[0]
hp.text = ""
hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
hr = hp.add_run("反应 · Reaction Theater ｜ 需求分析与设计方案")
set_run_font(hr, "宋体", 8.5, False, RGBColor(0x88, 0x88, 0x88))
pPr = hp._p.get_or_add_pPr()
pBdr = OxmlElement("w:pBdr")
bottom = OxmlElement("w:bottom")
bottom.set(qn("w:val"), "single")
bottom.set(qn("w:sz"), "4")
bottom.set(qn("w:space"), "2")
bottom.set(qn("w:color"), "BBBBBB")
pBdr.append(bottom)
pPr.append(pBdr)

# 页脚
footer = sec.footer
fp = footer.paragraphs[0]
fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
add_page_number(fp)

# 封面不显示页眉页脚
sec.first_page_header.paragraphs[0].text = ""
sec.first_page_footer.paragraphs[0].text = ""

# ============================== 封面 ==============================
for _ in range(4):
    doc.add_paragraph()

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("计算机图形学 · 课程作业")
set_run_font(r, "微软雅黑", 11, False, RGBColor(0x77, 0x77, 0x77), latin="Arial")

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(22)
r = p.add_run("化学反应可视化项目")
set_run_font(r, "微软雅黑", 30, True, NAVY, latin="Arial")

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(10)
r = p.add_run("《反应 · Reaction Theater》需求分析与设计方案")
set_run_font(r, "微软雅黑", 14, False, BLUE, latin="Arial")

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(30)
r = p.add_run("基于 WebGL2 的交互式化学反应可视化")
set_run_font(r, "宋体", 11, False, GRAY)

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(6)
p.paragraph_format.space_after = Pt(40)
r = p.add_run("—  自选物质 · 设定条件 · 宏观现象 · 原子级动画 · 自动配平  —")
set_run_font(r, "宋体", 10, False, RGBColor(0x88, 0x88, 0x88))

cover_rows = [
    ("项目类型", "计算机图形学课程设计 · 交互式教学可视化"),
    ("核心技术", "WebGL2 / GLSL / SDF 光线步进 / Canvas2D / 矩阵零空间配平"),
    ("对应题目", "第 1 题 需求分析；第 2 题 设计方案与日程"),
    ("完成日期", "2026 年 11 月"),
]
for k, v in cover_rows:
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(5.9)
    p.paragraph_format.first_line_indent = Cm(-3.5)
    p.paragraph_format.space_after = Pt(10)
    p.paragraph_format.tab_stops.add_tab_stop(Cm(5.9))
    r0 = p.add_run(k + "\t")
    set_run_font(r0, "微软雅黑", 10, True, RGBColor(0x55, 0x55, 0x55), latin="Arial")
    r1 = p.add_run(v)
    set_run_font(r1, "宋体", 10, False, RGBColor(0x33, 0x33, 0x33))

doc.add_page_break()

# ============================== 第 1 题 ==============================
current = "q1"
heading("第 1 题　需求分析：基于 WebGL2 的化学反应可视化", 1)

heading("1.1　选题背景与项目定位", 2)
body("化学教学长期存在一个明显的尺度断层：课本呈现的是化学方程式和静态示意图，实验课呈现的是颜色变化、气泡、沉淀等宏观现象，而介于两者之间的分子尺度过程——分子如何靠近、旧键如何断裂、原子如何重排、新键如何生成——学生只能依靠想象。这个尺度恰恰是理解质量守恒、复分解反应条件、氧化还原电子转移等核心概念的关键。本项目《反应 · Reaction Theater》正是针对这一断层设计的：它允许用户在浏览器中自由选择物质、设定反应条件，在同一块画布上从宏观实验现象切换到原子级反应动画，并自动给出配平后的化学方程式。")
body("项目定位为“可交互的化学反应剧场”，而不是一个化学题库或方程式查询工具。它的核心体验是“看见”：看见烧杯里的溶液由蓝变浅绿，看见铁表面析出红色的铜，看见氢分子与氧分子靠近、化学键断裂、原子重新组合成水分子。用户不需要预先知道产物是什么，只需要选择反应物和条件，系统会判断反应能否发生、给出理由、播放对应动画，并把现象、方程式和教学注解组织在同一屏内。")
body("选择这个题目，主要基于三点考虑。第一，图形学在本项目中不是包装，而是内容本身：分子渲染、键的断裂与生成、液体与粒子效果，这些图形学技术直接承担了教学表达；如果去掉实时渲染，项目就不成立。第二，经过竞品调研，市场上尚不存在把“自选物质、条件门控、自动配平、宏观现象、原子级动画”五件事同时做到的消费级产品，存在明确的差异化空间。第三，项目的技术栈与课程内容高度吻合：WebGL2 着色器、光照与材质、粒子系统、动画插值、几何变换都能在项目中得到实际应用，而不是停留在演示层面。")

heading("1.2　目标用户与使用场景", 2)
body("本项目的目标用户可以分为四类，分别对应自学、教学、展陈与机构采购四种场景。")
table(
    ["用户角色", "使用场景", "核心诉求"],
    [
        ("初三至高一学生", "课后自学、复习、考前查漏", "看懂反应为什么发生，而不是背方程式"),
        ("化学教师", "课堂演示、讲解微观机理", "零风险展示危险实验，可暂停、可回放"),
        ("科普展馆 / 研学机构", "触摸屏互动展项", "吸引注意力、可重复演示、无耗材"),
        ("家长 / 学校", "虚拟仿真实验、课后服务", "零安装、可嵌入网页、成本低"),
    ],
    [3.4, 6.2, 6.4],
    cap="表 1　目标用户与使用场景",
)
body("其中，初三至高一学生是核心用户。他们刚接触化学方程式，最大的困难不是记忆，而是无法把符号与微观过程对应起来。化学教师是高频传播者，他们需要的是零风险、可重复、可暂停讲解的演示工具——钠与水、铝热反应、铁在氧气中燃烧这类实验在普通教室里很难安全完成。科普展馆与研学机构看重的是互动性和停留时长，触摸屏上的“选物质—看反应”天然适合排队体验。家长与学校则关注零安装、低成本与可嵌入性。")

heading("1.3　竞品分析", 2)
body("现有产品大致可以分为四类，每一类只覆盖了完整学习链路中的一段。")
table(
    ["类别", "代表产品", "做了什么", "缺什么"],
    [
        ("宏观虚拟实验室", "BEAKER、NOBOOK、Labster、ChemCollective", "倒试剂、看颜色与气泡、拖拽器材", "看不到原子与化学键，不自动推导方程式"),
        ("分子查看器", "MolView、Avogadro、ChemDoodle 3D", "展示精确的三维分子结构", "分子是静态的，没有反应过程"),
        ("机理动画", "ChemTube3D、OC3D、Mechanisms App", "3D 演示键的断裂与形成", "精选库、以有机为主，不能自选组合，不联动宏观"),
        ("方程式 / 热力学", "ChemReaX、PhET 配平、ChemicalAid", "配平、计算热力学与平衡", "只给答案，不给画面"),
    ],
    [3.0, 5.4, 4.2, 4.6],
    cap="表 2　竞品分类与能力边界",
)
body("宏观虚拟实验室把“倒试剂、看现象”做得很好，但画面停留在烧杯外部，看不到原子与化学键，也不会从现象自动推导方程式。分子查看器能展示精确的三维结构，但分子是静态的，没有反应过程。机理动画在键的断裂与形成上非常专业，但内容是精选库、以有机化学为主，用户不能自由组合物质，也不与宏观现象联动。方程式与热力学工具能给出答案，却不给画面。")
body("把这四类放在一起看，会发现一个明显的空白：同时做到“自选物质、条件门控、自动配平、宏观现象、原子级动画”的产品，在消费级市场里并不存在。原因也不难理解：做机理动画的团队多是化学教授，内容强但工程弱，只做有机、只做精选；做虚拟实验室的团队是教育公司，追求覆盖面，渲染停在宏观；做方程式引擎的团队则不碰画面。而无机化学与高中化学恰好是被忽略的一块——金属与酸、复分解、燃烧、电解，这些反应的机理动画少得可怜，但中学生最需要的恰恰是这一块。")

heading("1.4　功能需求", 2)
body("按照 MoSCoW 方法，功能需求划分为必须、应当、可选与本期不做四档。")
table(
    ["级别", "功能"],
    [
        ("Must（必须）", "物质库浏览与搜索；选择 1~2 种物质；7 种反应条件开关；开始反应；自动配平并显示方程式；实验现象列表；微观 / 宏观视图切换；播放、暂停、进度拖动、倍速"),
        ("Should（应当）", "反应失败原因解释；教学注解；反应类型标注；条件缺失时高亮提示；示例演示链接；响应式布局"),
        ("Could（可选）", "复制方程式；截图导出；反应速率模式；电子转移可视化；挑战关卡"),
        ("Won't（本期不做）", "任意反应预测；有机反应机理；三维实验器材自由搭建"),
    ],
    [3.2, 12.8],
    cap="表 3　功能需求（MoSCoW）",
    first_col_bold=True,
)
body("其中“自动配平”和“失败原因解释”是两个关键设计。前者让用户不必手工配平，把注意力放在反应本身；后者让“不反应”也成为一种学习反馈——例如铜与稀盐酸混合时，系统会明确提示“铜的活动性排在氢之后，不能置换出酸中的氢”，而不是简单地显示“无反应”。这两个功能共同构成了项目的教学闭环：选择—判断—观察—解释。")

heading("1.5　非功能需求", 2)
body("除功能之外，项目还对性能、兼容性与可维护性提出了明确指标，具体如下。")
table(
    ["维度", "指标"],
    [
        ("帧率", "桌面端 ≥50fps @1600×1000（微观视图），宏观视图 ≥55fps"),
        ("首屏", "本地打开 <1.5s；无外部资源请求，断网可用"),
        ("兼容", "WebGL2 + 浮点纹理；Chrome / Edge / Firefox / Safari 16+"),
        ("响应", "切换物质或条件 <50ms；点击反应到出现方程式 <100ms"),
        ("可维护", "化学数据、规则、渲染三层解耦，新增反应不改渲染代码"),
        ("可访问", "色盲友好（沉淀与气体同时用文字、符号标注）；按钮可键盘操作"),
    ],
    [3.2, 12.8],
    cap="表 4　非功能需求",
    first_col_bold=True,
)
body("这些指标不是拍脑袋定的，而是和实现方案直接对应：帧率决定了原子上限与光线步进步数，首屏决定了必须程序化生成素材，兼容性决定了必须以 WebGL2 为基础并准备降级提示，可维护性决定了化学引擎与渲染层必须解耦。")

heading("1.6　技术可行性", 2)
body("从渲染能力看，WebGL2 提供了本项目所需的全部关键特性：浮点纹理、片元着色器中的动态循环、实例化、帧缓冲与多重渲染目标。分子的球棍模型可以用 SDF 光线步进在片元着色器中直接求交，原子与化学键的数据通过两张浮点纹理传入，每帧只需上传几 KB，避免了维护大量顶点缓冲与实例数据。宏观视图则使用 Canvas2D 绘制，玻璃、液体、气泡、沉淀、火焰都可以用渐变与粒子实现，性能开销远低于三维体积渲染。")
body("从计算分工看，WebGL2 没有计算着色器，但本项目的化学计算发生在 CPU，且频率很低：用户点击“开始反应”时进行一次规则匹配与配平，之后每帧只做动画插值与纹理上传。渲染在 GPU，逻辑在 CPU，分工合理，不会因为缺少 compute shader 而受限。")
body("从实现证据看，项目已经完成可运行原型：73 种物质、29 个精编反应、9 类反应规则，化学内核的 54 项单元测试全部通过；微观与宏观两套渲染均已在 Chrome 中实际跑通，并完成了多轮截图验证。这说明技术路线不是纸上推演，而是已经被验证过的。")

heading("1.7　难度评估", 2)
table(
    ["模块", "难度", "说明"],
    [
        ("化学数据与分子式解析", "★★★", "括号、结晶水、电荷；边界多，需要单元测试覆盖"),
        ("配平算法", "★★★", "有理数高斯消元 + 零空间，数学不难但容易出现符号与分母问题"),
        ("反应规则引擎", "★★★★", "活动性顺序、溶解性表、复分解条件，容易漏判"),
        ("微观 SDF 渲染", "★★★★", "着色器调试成本高；纹理布局、法线、光照都要手写"),
        ("动画编排", "★★★★", "原子映射、路径规划、节奏控制，直接决定观感"),
        ("宏观现象", "★★★", "参数调优占时间，技术难度中等"),
        ("内容（现象与注解）", "★★★★", "29 个反应的化学描述必须准确，工作量容易被低估"),
    ],
    [4.6, 2.2, 9.2],
    cap="表 5　模块难度评估",
)
body("总体难度为四星（满分五星）。难点不在“能不能做”，而在“化学是否严谨、动画是否好看”。配平算法与分子式解析属于中等难度，但边界情况多，需要测试覆盖；反应规则引擎需要处理活动性顺序、溶解性、复分解条件，容易漏判；SDF 渲染的着色器调试成本高，但一旦跑通就非常稳定；动画编排最考验设计，原子映射与路径规划直接决定观感。")

heading("1.8　风险与对策", 2)
table(
    ["风险", "影响", "对策"],
    [
        ("化学错误", "教学场景不可接受", "限定反应库；54 项单元测试；现象文案人工核对"),
        ("范围爆炸", "做不完或质量下降", "明确 73 物质 / 29 精编 / 9 类规则的上限"),
        ("着色器调试困难", "黑屏、编译失败、进度受阻", "错误浮层显示编译日志；先做最小球体再扩展"),
        ("动画像“彩色小球乱飞”", "失去教学意义", "四阶段编排 + 贝塞尔错峰 + 键的淡入淡出"),
        ("性能不足", "演示卡顿", "原子上限 32、键上限 48；设备像素比封顶"),
        ("内容工作量", "延期", "规则引擎覆盖常见组合，精编反应优先做演示效果好的"),
    ],
    [3.4, 5.2, 7.4],
    cap="表 6　主要风险与对策",
)
body("在这些风险中，最需要提前防范的是“化学错误”和“范围爆炸”。前者决定项目能不能用于教学，后者决定项目能不能按时完成。两者都通过“限定边界 + 自动化测试 + 内容优先级”来控制，而不是靠后期补救。")

heading("1.9　项目边界", 2)
body("为了保证六周内可交付，项目明确划定以下边界：")
bullet("面向初中与高中无机化学，不覆盖有机反应机理与量子化学计算。")
bullet("反应库是教学简化模型，不承诺预测任意反应；未收录的组合会返回“无反应”并说明理由。")
bullet("复杂物质（如 Fe₂(SO₄)₃）的微观结构使用离子拼接或示意性排布，不是量子化学构型。")
bullet("宏观画面是示意性可视化，不是物理仿真，不追求照片级真实。")

heading("1.10　可行性结论", 2)
body("综合来看，本项目在技术、内容与工期三个维度上都是可行的。技术上，WebGL2 的能力边界覆盖了全部渲染需求，原型已经验证；内容上，73 种物质与 29 个精编反应足以支撑一次完整的课堂演示与课程答辩，规则引擎还能覆盖大量未精编的常见组合；工期上，六周的计划为化学内核、渲染、动画、内容与打磨分别留出了时间，并把风险最高的着色器调试放在第三周，留有回旋余地。因此，项目难度中等偏上，但风险可控，适合作为计算机图形学课程的综合实践项目。")

# ============================== 第 2 题 ==============================
doc.add_page_break()
current = "q2"
heading("第 2 题　设计思路、实现方案与实现计划", 1)

heading("2.1　设计思路", 2)
body("整个项目的设计可以概括为一句话：化学做骨，图形做皮，动画做魂。化学引擎负责“反应是否发生、产物是什么、系数是多少”，渲染层负责“看起来怎么样”，动画层负责“过程如何被理解”。三者通过一份统一格式的“反应脚本”连接，任何一层都可以独立替换。")
body("第一条原则是化学与渲染解耦。化学引擎只输出结构化数据：反应物、产物、系数、现象、视觉效果、教学注解；渲染层不关心元素守恒，也不关心活动性顺序。这样两边可以并行开发，新增反应只需要补数据，不需要改渲染代码。")
body("第二条原则是双尺度叙事。宏观视图回答“看到什么”，微观视图回答“为什么会这样”。两个视图共享同一份反应结果，用户可以在同一屏内切换，形成“现象—机理”的对照。")
body("第三条原则是把“条件”做成玩法。条件不是装饰，而是反应能否发生的前置判断。用户点开“点燃”才能看到燃烧，点开“催化剂”才能看到过氧化氢分解；条件不满足时，系统给出具体的化学解释，而不是简单报错。")
body("第四条原则是程序化优先。所有几何、纹理、粒子都由代码生成，不依赖外部模型与贴图。这既保证了离线可用与加载速度，也避免了素材版权与风格不统一的问题。")

heading("2.2　总体架构", 2)
body("系统分为交互层、化学引擎层、渲染与动画层三部分，数据单向流动：")
code_block([
    "[交互层]   物质选择 / 条件开关 / 播放控制 / 结果面板",
    "      |",
    "      v",
    "[化学引擎] 分子式解析 -> 规则匹配 -> 条件门控 -> 配平 -> 反应脚本",
    "      |",
    "      v",
    "[渲染层]   微观 SDF / 宏观 Canvas2D / 动画编排 / 教学面板",
])
table(
    ["模块", "职责", "关键文件"],
    [
        ("化学引擎", "分子式解析、离子成盐、配平、规则匹配、条件门控", "src/chem/*.js"),
        ("微观渲染", "SDF 光线步进、球棍模型、光照与色调映射", "src/gfx/micro.js"),
        ("宏观渲染", "烧杯、液体、气泡、沉淀、火焰、烟雾", "src/gfx/macro.js"),
        ("动画编排", "原子映射、路径插值、键的淡入淡出", "src/app/animation.js"),
        ("界面层", "物质库、条件、结果面板、播放控制", "src/app/ui.js、main.js"),
    ],
    [3.2, 9.6, 3.2],
    cap="表 7　模块划分",
    first_col_bold=True,
)
body("这种分层带来的直接好处是：化学引擎可以单独做单元测试，不需要浏览器；渲染层可以拿固定的假数据调试，不需要等化学逻辑完成；界面层只负责状态与事件，不掺业务逻辑。项目实施时，这三部分确实是并行推进的。")

heading("2.3　化学引擎设计", 2)
heading("2.3.1　分子式解析", 3)
body("分子式解析采用递归下降，支持元素符号、下标、括号、结晶水与电荷。解析结果是一个元素计数字典与电荷数，供后续配平使用。例如：")
code_block([
    "Ca(OH)2      -> { Ca:1, O:2, H:2 }",
    "Fe2(SO4)3    -> { Fe:2, S:3, O:12 }",
    "CuSO4·5H2O   -> { Cu:1, S:1, O:9, H:10 }",
    "NH4+         -> 电荷 +1        SO4^2- -> 电荷 -2",
])
body("解析器对每个字符都做合法性检查，遇到未知元素或括号不匹配时返回空值，而不是抛异常。这样上层可以用统一的方式处理“输入非法”，也方便测试覆盖边界情况。")

heading("2.3.2　离子成盐", 3)
body("盐的化学式由阳离子与阴离子的电荷交叉得到：取两种离子电荷绝对值的最大公约数，分别除以公约数得到下标；多原子离子在下标大于 1 时自动加括号。例如：")
code_block([
    "Al3+ + SO4^2-  ->  Al2(SO4)3",
    "Ca2+ + Cl-     ->  CaCl2",
    "Cu2+ + OH-     ->  Cu(OH)2",
    "NH4+ + Cl-     ->  NH4Cl",
])

heading("2.3.3　配平算法", 3)
body("配平的本质是求元素守恒矩阵的零空间。把反应物记为正、产物记为负，构造矩阵 A（行是元素，列是物种），寻找正整数向量 x，使得 A·x = 0。")
code_block([
    "Fe + O2 -> Fe3O4",
    "",
    "          Fe    O2   Fe3O4",
    "Fe  [     1     0    -3   ]",
    "O   [     0     2    -4   ]",
    "",
    "解得 x = (3, 2, 1)   ->   3Fe + 2O2 = Fe3O4",
])
body("具体实现分为五步：")
numlist([
    "用有理数（Frac 类）构造增广矩阵，避免浮点误差；",
    "做高斯消元，化为行最简形，记录主元列；",
    "对每个自由变量取 1，回代得到零空间的一组基；",
    "选取全同号的基向量，乘以分母的最小公倍数，再除以最大公约数；",
    "若零空间维数大于 1，取系数和最小的一组作为结果。",
])
body("离子方程式只需在矩阵中增加一行电荷守恒。由于全程使用整数与分数运算，结果不会出现 0.9999 这样的浮点问题，可以直接用于显示与后续计算。")

heading("2.3.4　反应规则", 3)
body("规则引擎覆盖九类常见反应，按优先级依次匹配，精编反应库优先于通用规则。")
table(
    ["规则", "判据", "示例"],
    [
        ("燃烧", "可燃物 + O₂ + 点燃", "CH₄ + O₂、Fe + O₂"),
        ("金属 + 酸", "活动性在氢之前；硝酸除外", "Zn + HCl"),
        ("金属 + 盐", "活动性强的置换弱的", "Fe + CuSO₄"),
        ("酸 + 碱", "中和反应", "NaOH + HCl"),
        ("酸 + 碳酸盐", "生成 CO₂", "CaCO₃ + HCl"),
        ("酸 + 碱性氧化物", "生成盐和水", "CuO + H₂SO₄"),
        ("碱 + 酸性氧化物", "生成盐和水", "CO₂ + Ca(OH)₂"),
        ("碱 + 盐", "生成难溶碱", "CuSO₄ + NaOH"),
        ("盐 + 盐", "生成沉淀", "AgNO₃ + NaCl"),
    ],
    [3.6, 7.4, 5.0],
    cap="表 8　九类反应规则",
    first_col_bold=True,
)
body("规则匹配失败时，引擎会区分“没有规则匹配”和“规则匹配但因条件不足而失败”，并返回具体原因。例如金属活动性不足、两种盐都可溶、硝酸与金属不生成氢气等，都会给出对应的解释，而不是统一的“无反应”。")

heading("2.3.5　条件门控", 3)
body("条件用集合表示，包括常温、点燃、加热、高温、催化剂、通电、光照。每个精编反应声明必需条件，通用规则在燃烧等场景下检查点燃。界面上的条件开关直接映射到这个集合，缺少条件时按钮会高亮闪烁，提示用户补上。条件不是“装饰性的标签”，而是参与反应判定的真实逻辑。")

heading("2.4　渲染设计", 2)
heading("2.4.1　微观视图：SDF 光线步进", 3)
body("微观视图没有使用网格实例化，而是把原子（球）与化学键（胶囊）编码进两张浮点纹理，在片元着色器中做光线步进。选择 SDF 的理由是：球体与胶囊的解析距离场写起来短、边缘平滑、透明与发光容易控制，而且不需要维护顶点缓冲、索引缓冲与实例属性。")
body("数据纹理的布局是：原子纹理宽 2、高 32，第一列存位置与半径，第二列存颜色与发光强度；化学键纹理宽 3、高 48，分别存起点、终点、颜色与透明度。每帧只需要更新几 KB 的浮点数据，通过 texSubImage2D 上传。")
code_block([
    "原子纹理  (2 x 32):   [ pos.xyz, radius ]  [ color.rgb, glow ]",
    "化学键纹理(3 x 48):   [ a.xyz, radius ]  [ b.xyz, alpha ]  [ color.rgb, 0 ]",
])
body("片元着色器中的场景距离函数对每个原子与化学键取最小值，并记录最近的材质索引；法线用四面体差分计算；着色使用主光、补光、底光三盏灯，叠加 Fresnel 边缘光、GGX 高光与次表面近似，最后做 ACES 色调映射与 gamma 校正。")
code_block([
    "float mapScene(vec3 p, out int mat) {",
    "  float d = 1e9;  mat = -1;",
    "  for (原子) d = min(d, length(p - c) - r);",
    "  for (键)   d = min(d, sdCapsule(p, a, b, r));",
    "  return d;",
    "}",
])
body("光线步进最多 96 步，命中即停，超过距离提前退出；原子上限 32、化学键上限 48，保证在集成显卡上也能维持可交互帧率。")

picture("02-reaction.png", 15.4, "图 1　微观视图：氢气燃烧过程中的原子重排")

heading("2.4.2　宏观视图：Canvas2D 分层绘制", 3)
body("宏观视图使用 Canvas2D，按“背景—辉光—台面—玻璃后层—液体—沉淀—气泡—玻璃前层—火焰—烟雾—火花”的顺序分层绘制。选择 Canvas2D 而不是三维体积渲染，是因为烧杯、液体、气泡这些元素用渐变与粒子就能表达清楚，性能开销远低于实时光线步进，而且风格统一、易于控制。")
bullet("玻璃：横向渐变、杯口椭圆、高光条与刻度线，透明但保留边缘。")
bullet("液体：纵向渐变、液面椭圆、折光高光与底部加深，颜色随反应渐变。")
bullet("气泡：径向渐变球体，按浮力上升，到液面破裂。")
bullet("沉淀：粒子下落、底部沉积，并叠加液体浑浊度。")
bullet("火焰与烟雾：多层贝塞尔舌、径向辉光、上升的软圆。")
body("所有粒子都保存像素坐标，画布尺寸变化时按比例缩放，避免布局变化后粒子跑到错误位置。这个细节在响应式布局与高 DPI 屏幕上尤其重要。")

picture("06-macro-combustion.png", 15.4, "图 2　宏观视图：铁在氧气中燃烧")

heading("2.4.3　双视图与交互", 3)
body("两个视图共享同一份反应脚本与同一套播放状态。切换视图不会重置动画进度，用户可以在宏观看到火焰后立刻切到微观，观察同一时刻的原子位置。相机支持拖拽旋转与滚轮缩放；播放条支持播放、暂停、进度拖动与 0.5/1/1.5 倍速；演示链接可以把“反应物 + 条件 + 进度 + 视图”编码进 URL，方便课堂直接跳到某个画面。")

heading("2.5　动画编排", 2)
body("反应动画被拆成四个阶段，每个阶段都有明确的视觉任务：")
table(
    ["阶段", "进度区间", "内容"],
    [
        ("靠近", "0 – 0.30", "反应物分子轻微抖动，化学键可见"),
        ("断键", "0.30 – 0.50", "反应物键透明度降为 0，原子开始移动"),
        ("迁移", "0.30 – 0.76", "原子沿二次贝塞尔曲线错峰移动，避免重叠"),
        ("成键", "0.48 – 1.00", "产物键淡入，发光脉冲，产物分子成形"),
    ],
    [3.0, 4.0, 9.0],
    cap="表 9　动画四阶段",
    first_col_bold=True,
)
body("原子映射采用“按元素匹配、就近选择”的贪心策略：为每个产物原子寻找同元素、距离最近且尚未占用的反应物原子；多余的原子淡出，新出现的原子从产物位置附近淡入。为避免两个产物分子同时成形时键交叉，每个产物分子有约 70 毫秒的错峰延迟。")
body("原子路径使用二次贝塞尔曲线，控制点在起终点中点的基础上加入与原子序号相关的侧向偏移，使多个原子不会挤在同一条直线上。配合错峰与缓动函数，整体观感更接近“分子在碰撞后重新组合”，而不是“小球直线飞过去”。")

picture("03-product.png", 15.4, "图 3　反应完成后：两个水分子")

heading("2.6　数据结构", 2)
body("精编反应以 JSON 结构描述，包含反应物、产物、条件、现象、视觉效果与教学注解。例如铁在氧气中燃烧：")
code_block([
    "{",
    '  "id": "fe_o2",',
    '  "name": "铁在氧气中燃烧",',
    '  "reactants": ["Fe", "O2"],',
    '  "products": ["Fe3O4"],',
    '  "conditions": ["ignite"],',
    '  "phenomena": ["剧烈燃烧，火星四射", "放出大量热", "生成黑色固体"],',
    '  "effects": { "flame": {...}, "glow": 1.0, "heat": 0.95, "sparks": 1.0 },',
    '  "note": "集气瓶底要预先放少量水或细沙……"',
    "}",
])
body("化学引擎在这个结构上补充系数、方程式 HTML、条件文本与来源标记，形成最终的“反应脚本”。渲染层只读取这个脚本，因此新增反应不需要修改任何渲染代码。")

heading("2.7　性能预算", 2)
body("为了让项目在集成显卡上也能流畅演示，各项资源都设定了明确上限。")
table(
    ["资源", "上限", "说明"],
    [
        ("原子", "32", "超出则减少分子副本数"),
        ("化学键", "48", "与原子数量联动"),
        ("纹理上传", "约 8 KB/帧", "32×2 + 48×3 个 RGBA32F 像素"),
        ("光线步进", "96 步", "命中即停，超距提前退出"),
        ("宏观粒子", "气泡 110 / 沉淀 80 / 烟雾 60", "Canvas2D 粒子"),
        ("设备像素比", "微观 ≤1.5、宏观 ≤2", "平衡清晰度与性能"),
    ],
    [3.4, 6.6, 6.0],
    cap="表 10　性能预算",
    first_col_bold=True,
)

heading("2.8　实现计划日程表", 2)
body("项目计划六周完成，按“先内核、再渲染、后内容”的顺序推进，并把风险最高的着色器调试放在第三周。")
table(
    ["周次", "目标", "交付物", "验收"],
    [
        ("第 1 周", "化学内核：分子式解析、离子成盐、配平、单元测试", "54 项测试通过", "配平 10 组全对"),
        ("第 2 周", "物质库、几何数据、规则引擎、精编反应库", "73 物质 / 29 反应", "规则匹配与失败原因正确"),
        ("第 3 周", "WebGL2 框架、SDF 球棍渲染、相机与交互", "可旋转的分子场景", "着色器无报错，≥50fps"),
        ("第 4 周", "原子级动画、双视图切换、界面与结果面板", "完整可玩 demo", "播放、暂停、拖动正常"),
        ("第 5 周", "宏观现象、粒子、火焰、视觉打磨", "宏观视图", "气泡、沉淀、火焰可辨识"),
        ("第 6 周", "测试、性能优化、文档、演示视频", "提交材料", "全流程无阻塞"),
    ],
    [2.0, 7.0, 4.0, 3.0],
    cap="表 11　六周实现计划",
)
body("投入比例大致为：化学 30%、渲染 45%、内容与打磨 25%。化学部分虽然占比不高，但它是项目的地基，必须在第一、二周完成并测试通过，否则后面的渲染没有可靠的数据来源。")

heading("2.9　验收标准", 2)
body("项目完成时，需要满足以下六条验收标准：")
numlist([
    "任选两种物质与条件，能在 100 毫秒内给出“反应 / 不反应”的结论与具体理由；",
    "所有收录反应的方程式经配平算法验证，系数正确；",
    "微观动画能清楚表现“断键—迁移—成键”三个阶段，原子不重叠、不穿模；",
    "宏观视图能区分气泡、沉淀、火焰、变色四类现象；",
    "桌面端稳定 ≥50fps，无 WebGL 报错；",
    "断网、双击 index.html 可完整运行，不依赖任何外部资源。",
])

heading("2.10　当前完成度", 2)
table(
    ["项目", "状态"],
    [
        ("物质库", "73 种（单质 / 氧化物 / 酸 / 碱 / 盐 / 有机物）"),
        ("精编反应", "29 个，含现象、视觉效果与教学注解"),
        ("规则引擎", "9 类，支持活动性顺序、溶解性、复分解条件"),
        ("配平", "有理数零空间算法，54 项测试全部通过"),
        ("微观渲染", "WebGL2 SDF，球棍模型 + 原子迁移 + 键变化"),
        ("宏观渲染", "Canvas2D，液体 / 气泡 / 沉淀 / 火焰 / 烟雾 / 火花"),
        ("交互", "选择、条件、播放控制、双视图、失败解释、演示链接"),
    ],
    [3.6, 12.4],
    cap="表 12　当前完成度",
    first_col_bold=True,
)
body("截至本文档完成时，项目已经具备完整的“选择—判断—观察—解释”闭环，并保留了继续扩充反应库与教学内容的接口。")

# ============================== 附录 ==============================
doc.add_page_break()
heading("附录　运行方式与演示路径", 1)
body("项目为纯前端实现，不依赖任何第三方库或外部资源。双击 reaction-theater 目录下的 index.html 即可运行；也可以在目录中执行 python -m http.server 8080，然后访问 http://localhost:8080。")
body("建议按以下顺序演示，可以在三分钟内覆盖项目的全部能力：")
numlist([
    "选择 H₂ 与 O₂，打开“点燃”，观察淡蓝色火焰与原子重排；",
    "选择 Fe 与 CuSO₄，观察溶液由蓝变浅绿、铁表面析出铜；",
    "选择 AgNO₃ 与 NaCl，切到宏观视图，观察白色沉淀；",
    "选择 Cu 与 HCl，查看“活动性不足”的失败解释；",
    "只选 CaCO₃，打开“高温”，观察分解反应。",
])
body("文档中的所有截图均来自项目的真实运行画面，使用无头 Chrome 渲染截取，未做后期合成。")

picture("05-macro-precip.png", 14.6, "图 4　宏观视图：氯化银白色沉淀")

doc.core_properties.title = "化学反应可视化项目：需求分析与设计方案"
doc.core_properties.author = "计算机图形学课程作业"
doc.core_properties.subject = "《反应 · Reaction Theater》"
doc.save(OUT)

# ============================== 统计 ==============================
print("saved:", OUT)
print("size KB:", round(os.path.getsize(OUT) / 1024, 1))
print("Q1 正文汉字数:", stats["q1"])
print("Q2 正文汉字数:", stats["q2"])
