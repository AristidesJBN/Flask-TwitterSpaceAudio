import requests
from flask import Flask, render_template, jsonify
from models.twitter_api import get_twitter_profile_pic

app = Flask(__name__)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/twitter/<username>')
def twitter_pic(username):
    try:
        url = get_twitter_profile_pic(username)
    except requests.Timeout:
        return jsonify({"success": False, "error": "Tempo esgotado ao consultar o serviço de imagens."}), 504
    except requests.RequestException:
        app.logger.exception("Falha ao consultar o serviço de imagens do Twitter")
        return jsonify({"success": False, "error": "Falha ao consultar o serviço de imagens."}), 502

    if url:
        return jsonify({"success": True, "url": url})
    return jsonify({"success": False, "error": "Usuário não encontrado"}), 404

if __name__ == '__main__':
    # Roda na porta 5000, acessível na rede local
    app.run(host='0.0.0.0', port=5000, debug=True)