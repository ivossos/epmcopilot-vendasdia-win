#!/usr/bin/env python3
"""Gera documento Word com ideias de tecnologia para ajudar o cliente na loja."""

from pathlib import Path
from docx import Document
from docx.shared import Pt, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.style import WD_STYLE_TYPE

PROJECT = Path(__file__).resolve().parent.parent
OUT_DOCX = PROJECT / "output" / "doc" / "Tecnologia_Cliente_Loja.docx"


def main():
    doc = Document()
    doc.add_heading("Tecnologias para Ajudar o Cliente na Loja", 0)

    doc.add_paragraph(
        "Este documento apresenta sugestões de tecnologias que podem ser aplicadas "
        "para melhorar a experiência do cliente nas lojas, aproveitando os dados "
        "e a infraestrutura já existentes no EPM Copilot e no dashboard de vendas."
    )

    # 1. Chatbot
    doc.add_heading("1. Chatbot / Assistente na Loja", level=1)
    doc.add_paragraph(
        "O projeto já possui um ChatBot no dashboard. Uma versão adaptada para a loja poderia:"
    )
    items = [
        '"Onde fica o produto X?" - usando layout/setores da loja',
        '"Quais promoções estão valendo hoje?" - usando dados de promoção',
        '"Tem o produto Y em estoque?" - integrando com dados de estoque/cobertura',
    ]
    for item in items:
        p = doc.add_paragraph(item, style="List Bullet")
    doc.add_paragraph()

    # 2. Terminal
    doc.add_heading("2. Terminal ou Tablet para Consulta", level=1)
    doc.add_paragraph(
        "Um totem ou tablet na entrada ou em pontos estratégicos poderia exibir:"
    )
    items = [
        "Promoções do dia",
        "Produtos em destaque",
        "Mapa da loja ou setores",
        "Informações de preço e disponibilidade",
    ]
    for item in items:
        doc.add_paragraph(item, style="List Bullet")
    doc.add_paragraph()

    # 3. QR Codes
    doc.add_heading("3. QR Codes nos Corredores", level=1)
    doc.add_paragraph(
        "QR codes que levam a páginas com:"
    )
    items = [
        "Promoções do setor",
        "Lista de produtos daquele corredor",
        "Informações de origem, validade, etc.",
    ]
    for item in items:
        doc.add_paragraph(item, style="List Bullet")
    doc.add_paragraph()

    # 4. Sinalização Digital
    doc.add_heading("4. Sinalização Digital", level=1)
    doc.add_paragraph(
        "Telas na loja exibindo em tempo real:"
    )
    items = [
        "Promoções",
        "Metas de vendas (ex: Meta do dia: 85%)",
        "Destaques por setor (Perecíveis, Mercearia, etc.)",
    ]
    for item in items:
        doc.add_paragraph(item, style="List Bullet")
    doc.add_paragraph()

    # 5. App para Colaborador
    doc.add_heading("5. App para o Colaborador", level=1)
    doc.add_paragraph(
        "Versão mobile do dashboard para a equipe de loja:"
    )
    items = [
        "Consultar preços e estoque na hora",
        "Ver metas e desempenho",
        "Ajudar o cliente com informações precisas",
    ]
    for item in items:
        doc.add_paragraph(item, style="List Bullet")
    doc.add_paragraph()

    # 6. Programa de Fidelidade
    doc.add_heading("6. Integração com Programa de Fidelidade", level=1)
    doc.add_paragraph(
        "Usar os dados de fluxo, ticket e comportamento para:"
    )
    items = [
        "Ofertas personalizadas",
        "Cupons no app ou no caixa",
        "Benefícios baseados em histórico de compras",
    ]
    for item in items:
        doc.add_paragraph(item, style="List Bullet")
    doc.add_paragraph()

    # Conclusão
    doc.add_heading("Conclusão", level=1)
    doc.add_paragraph(
        "Os dados que vocês já possuem (por filial, canal, categoria, promoções, estoque) "
        "são a base para todas essas iniciativas. O próximo passo seria priorizar 1-2 "
        "delas (ex: chatbot + totem, ou app do colaborador) e desenhar o fluxo de uso na loja."
    )

    # Rodapé
    doc.add_paragraph()
    doc.add_paragraph(
        "Documento gerado pelo EPM Copilot - Grupo Savegnago",
        style="Intense Quote"
    )

    OUT_DOCX.parent.mkdir(parents=True, exist_ok=True)
    doc.save(OUT_DOCX)
    print(f"Documento criado: {OUT_DOCX}")


if __name__ == "__main__":
    main()
