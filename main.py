import smtplib
from email.message import EmailMessage
import random

def gerar_codigo_verificacao():
    # Gera um código numérico de 6 dígitos
    return str(random.randint(100000, 999999))

def enviar_email_verificacao(email_destino, codigo):
    # Configurações do servidor do remetente
    EMAIL_REMETENTE = "cantina.lindaura26@gmail.com"
    SENHA_APPLICATIVO = "@Cantina2026"  # 16 dígitos gerados no Google
    
    # Criando a estrutura do e-mail
    msg = EmailMessage()
    msg['Subject'] = "Seu Código de Verificação"
    msg['From'] = EMAIL_REMETENTE
    msg['To'] = email_destino

    # Corpo do e-mail formatado em HTML para melhor aparência
    html_conteudo = f"""
    <html>
        <body style="font-family: Arial, sans-serif; color: #333;">
            <div style="max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 5px;">
                <h2 style="color: #4A90E2;">Verificação de Conta</h2>
                <p>Olá,</p>
                <p>Obrigado por se cadastrar. Use o código de segurança abaixo para validar seu acesso:</p>
                <div style="background-color: #f4f4f4; padding: 15px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 5px; color: #4A90E2; border-radius: 4px; margin: 20px 0;">
                    {codigo}
                </div>
                <p>Se você não solicitou este código, ignore este e-mail.</p>
                <br>
                <p>Atenciosamente,<br>Sua Equipe</p>
            </div>
        </body>
    </html>
    """
    
    # Define o conteúdo como HTML
    msg.set_content("Seu código de verificação é: " + codigo) # Backup em texto simples
    msg.add_alternative(html_conteudo, subtype='html')

    # Configuração e conexão com o servidor SMTP do Gmail
    try:
        # Porta 587 é o padrão seguro para TLS
        with smtplib.SMTP('smtp.gmail.com', 587) as smtp:
            smtp.starttls() # Inicia a criptografia TLS
            smtp.login(EMAIL_REMETENTE, SENHA_APPLICATIVO)
            smtp.send_message(msg)
            print(f"E-mail de verificação enviado com sucesso para {email_destino}!")
    except Exception as e:
        print(f"Erro ao enviar o e-mail: {e}")

# --- Execução do Fluxo ---
if __name__ == "__main__":
    email_usuario = "cliente@example.com" # Substitua pelo e-mail do destinatário
    
    # 1. Gerar o token/código
    codigo_seguranca = gerar_codigo_verificacao()
    
    # 2. Enviar por e-mail
    enviar_email_verificacao(email_usuario, codigo_seguranca)
    
    # 3. No seu sistema real, salve esse 'codigo_seguranca' no banco de dados temporariamente
    # para validar quando o usuário digitá-lo na tela.
