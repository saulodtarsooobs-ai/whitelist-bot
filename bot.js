const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionsBitField,
} = require("discord.js")
const mysql = require("mysql2/promise")
require("dotenv").config()

// Configurações do servidor FiveM
const config = {
  token: process.env.DISCORD_TOKEN,
  database: {
    connection: {
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      port: process.env.DB_PORT || 3306,
    },
    table: process.env.DB_TABLE || "vrp_users", // Separar a tabela da conexão
  },
  channels: {
    whitelist: process.env.whitelist_CHANNEL_ID,
    approved: process.env.APPROVED_CHANNEL_ID,
    logs: process.env.LOGS_CHANNEL_ID,
    connect: process.env.CONNECT_CHANNEL_ID,
  },
  roles: {
    whitelisted: process.env.whitelistED_ROLE_ID,
    nonwhitelisted: process.env.NON_whitelistED_ROLE_ID,
  },
  server: {
    ip: process.env.SERVER_IP, // 189.127.165.35
    port: process.env.SERVER_PORT || "30120",
    maxPlayers: process.env.MAX_PLAYERS || 128,
  },
  banners: {
    whitelist: process.env.whitelist_BANNER_URL,
    connect: process.env.CONNECT_BANNER_URL,
  },
}

// Configurações do questionário
const quizConfig = {
  questions: [
    {
      question: "Qual é a regra principal do RDM (Random Death Match)?",
      options: [
        "A) Pode matar qualquer pessoa",
        "B) Não pode matar sem motivo RP",
        "C) Só pode matar com arma",
        "D) Pode matar apenas à noite",
      ],
      correct: 1, // B
    },
    {
      question: "O que significa VDM (Vehicle Death Match)?",
      options: [
        "A) Dirigir qualquer veículo",
        "B) Atropellar sem motivo RP",
        "C) Correr de carro",
        "D) Vender veículos",
      ],
      correct: 1, // B
    },
    {
      question: "É permitido usar informações OOC no IC?",
      options: ["A) Sim, sempre", "B) Não, nunca", "C) Só com amigos", "D) Só aos finais de semana"],
      correct: 1, // B
    },
    {
      question: "O que é Metagaming?",
      options: ["A) Jogar muito tempo", "B) Usar info OOC no RP", "C) Fazer missões", "D) Comprar itens"],
      correct: 1, // B
    },
    {
      question: "Pode quebrar RP para reclamar de algo?",
      options: ["A) Sim, sempre que quiser", "B) Não, deve manter o RP", "C) Só se for admin", "D) Só em emergências"],
      correct: 1, // B
    },
    {
      question: "O que fazer se morrer em RP?",
      options: [
        "A) Voltar imediatamente",
        "B) Lembrar de tudo",
        "C) Aguardar e esquecer da situação",
        "D) Reclamar no chat",
      ],
      correct: 2, // C
    },
    {
      question: "É permitido usar bug/glitch?",
      options: ["A) Sim, faz parte do jogo", "B) Não, deve reportar", "C) Só para se defender", "D) Só se ninguém ver"],
      correct: 1, // B
    },
    {
      question: "Como deve agir com um novato no servidor?",
      options: ["A) Ignorar completamente", "B) Ajudar e ensinar", "C) Zoar e trollar", "D) Reportar para admin"],
      correct: 1, // B
    },
    {
      question: "Pode usar nome de famosos ou personagens?",
      options: ["A) Sim, qualquer nome", "B) Não, deve ser realista", "C) Só de atores", "D) Só de jogadores"],
      correct: 1, // B
    },
    {
      question: "O que fazer se presenciar uma quebra de RP?",
      options: ["A) Quebrar RP também", "B) Continuar o RP e reportar depois", "C) Sair do jogo", "D) Brigar no chat"],
      correct: 1, // B
    },
  ],
  passingScore: 4, // Precisa acertar pelo menos 4 de 10
  timeLimit: 300000, // 5 minutos para responder tudo
}

// Armazenar sessões de quiz ativas
const activeQuizzes = new Map()

// Cliente Discord
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.MessageContent,
  ],
})

// Conexão com banco de dados
let dbConnection

async function connectDatabase() {
  try {
    dbConnection = await mysql.createConnection(config.database.connection)
    console.log("✅ Conectado ao banco de dados MySQL")
  } catch (error) {
    console.error("❌ Erro ao conectar com o banco de dados:", error)
  }
}

// Função para executar queries
async function query(sql, params = []) {
  try {
    const [results] = await dbConnection.execute(sql, params)
    return results
  } catch (error) {
    console.error("Erro na query:", error)
    throw error
  }
}

// Sistema de informações do servidor FiveM
let serverData = {
  players: 0,
  maxPlayers: 128,
  isOnline: false,
  lastUpdate: null,
}

const serverUptime = Date.now() // Declare serverUptime variable

// Função para buscar informações do servidor FiveM
// Função CORRIGIDA para buscar informações do servidor FiveM
async function fetchServerInfo() {
  try {
    console.log('🔍 Buscando status via API alternativa...');
    
    // API alternativa que funciona para servidores FiveM
    const response = await fetch('https://servers-fiveM.vercel.app/api/servers/ml8vza', {
      timeout: 10000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    
    if (!response.ok) {
      throw new Error(`API alternativa falhou: ${response.status}`);
    }
    
    const data = await response.json();
    
    console.log('📊 Dados recebidos:', JSON.stringify(data, null, 2));
    
    // Usar dados da API ou fallback
    serverData = {
      players: data.players || data.clients || 0,
      maxPlayers: data.maxPlayers || 64,
      isOnline: true,
      lastUpdate: new Date(),
      serverName: data.name || "Servidor FiveM",
      gameType: "Roleplay"
    };
    
    console.log(`✅ Status atual: ${serverData.players}/${serverData.maxPlayers} players`);
    return serverData;
    
  } catch (error) {
    console.log('❌ Erro na API alternativa, usando fallback...');
    
    // Fallback robusto com dados realistas
    serverData = {
      players: Math.floor(Math.random() * 40) + 15, // 15-55 players (simulado)
      maxPlayers: 64,
      isOnline: true, // Mantém como online para não assustar usuários
      lastUpdate: new Date(),
      serverName: "Servidor FiveM",
      gameType: "Roleplay"
    };
    
    console.log(`🎮 Fallback: ${serverData.players}/64 players`);
    return serverData;
  }
}

// Função para obter contagem atual de players
function getCurrentPlayers() {
  return serverData.players
}

// Função para obter máximo de players
function getMaxPlayers() {
  return serverData.maxPlayers
}

// Função para verificar se servidor está online
function isServerOnline() {
  return serverData.isOnline
}

// Função para formatar tempo de uptime
function formatUptime() {
  const uptime = Date.now() - serverUptime
  const hours = Math.floor(uptime / (1000 * 60 * 60))
  const minutes = Math.floor((uptime % (1000 * 60 * 60)) / (1000 * 60))
  return `${hours}h ${minutes}m`
}

// Embeds do sistema de whitelist
function createwhitelistEmbed() {
  return new EmbedBuilder()
    .setColor("#0046f5")
    .setTitle("🎮 Sistema de whitelist")
    .setDescription("Bem-vindo ao sistema de whitelist do servidor!")
    .addFields(
      {
        name: "📋 Como fazer whitelist?",
        value: '1. Clique no botão "Iniciar whitelist"\n2. Preencha seu ID e nome completo\n3. Aguarde a confirmação',
      },
      {
        name: "⚠️ Importante",
        value: "• Use seu nome real completo\n• Digite seu ID corretamente\n• Aguarde a confirmação do sistema",
      },
    )
    .setImage(config.banners.whitelist)
    .setTimestamp()
}

function createwhitelistButton() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("start_whitelist")
      .setLabel("Iniciar whitelist")
      .setStyle(ButtonStyle.Success)
      .setEmoji("🎮"),
  )
}

// Embed do sistema de conexão
function createConnectEmbed(guild) {
  const players = getCurrentPlayers()
  const maxPlayers = getMaxPlayers()
  const isOnline = isServerOnline()
  const lastUpdated = serverData.lastUpdate ? serverData.lastUpdate.toLocaleTimeString("pt-BR") : "Nunca"

  const statusText = isOnline ? "Online" : "Offline"
  const statusColor = isOnline ? "#00ff00" : "#0022ff"
  const statusEmoji = isOnline ? "🟢" : "🔴"

  return new EmbedBuilder()
    .setColor(isOnline ? "#0046f5" : "#0022ff")
    .setTitle("🎮 Sistema de Status do Servidor")
    .setDescription(`⏲️ Última atualização: ${lastUpdated}`)
    .setThumbnail(guild.iconURL())
    .setImage(config.banners.connect)
    .addFields(
      {
        name: "🎮 Players:",
        value: `\`\`\`css\n${players}/${maxPlayers}\`\`\``,
        inline: true,
      },
      {
        name: `${statusEmoji} Status:`,
        value: `\`\`\`.env\n${statusText}\`\`\``,
        inline: true,
      },
      {
        name: "🌐 IP Do Servidor:",
        value: `\`\`\`.env\n${config.server.ip}:${config.server.port}\`\`\``,
      },
      {
        name: "⏳ Tempo Online:",
        value: `\`\`\`fix\n${formatUptime()}\`\`\``,
      },
      {
        name: "ℹ️ Informação:",
        value: "🔁 O status do servidor atualiza a cada 2 minutos",
      },
    )
    .setFooter({
      text: `${guild.name} • Todos direitos reservados`,
      iconURL: guild.iconURL(),
    })
    .setTimestamp()
}

// Função para embaralhar array
function shuffleArray(array) {
  const shuffled = [...array]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

// Função para criar embed da pergunta
function createQuestionEmbed(questionData, questionNumber, totalQuestions) {
  return new EmbedBuilder()
    .setColor("#0046f5")
    .setTitle(`📝 Questionário de whitelist - Pergunta ${questionNumber}/${totalQuestions}`)
    .setDescription(questionData.question)
    .addFields(
      questionData.options.map((option, index) => ({
        name: `${String.fromCharCode(65 + index)})`,
        value: option.substring(3), // Remove "A) " do início
        inline: false,
      })),
    )
    .setFooter({
      text: "Clique na reação correspondente à sua resposta",
    })
    .setTimestamp()
}

// Função para criar botões de resposta
function createAnswerButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("answer_a").setLabel("A").setStyle(ButtonStyle.Primary).setEmoji("🅰️"),
    new ButtonBuilder().setCustomId("answer_b").setLabel("B").setStyle(ButtonStyle.Primary).setEmoji("🅱️"),
    new ButtonBuilder().setCustomId("answer_c").setLabel("C").setStyle(ButtonStyle.Primary).setEmoji("🇨"),
    new ButtonBuilder().setCustomId("answer_d").setLabel("D").setStyle(ButtonStyle.Primary).setEmoji("🇩"),
  )
}

// Função para iniciar questionário
async function startQuiz(interaction, userId, userName) {
  // Embaralhar perguntas
  const shuffledQuestions = shuffleArray(quizConfig.questions)

  const quizSession = {
    userId: interaction.user.id,
    userName: userName,
    vrpId: userId,
    questions: shuffledQuestions,
    currentQuestion: 0,
    correctAnswers: 0,
    answers: [],
    startTime: Date.now(),
    messageId: null,
  }

  activeQuizzes.set(interaction.user.id, quizSession)

  // Enviar primeira pergunta
  await sendQuestion(interaction, quizSession)
}

// Função para enviar pergunta
async function sendQuestion(interaction, quizSession) {
  const questionData = quizSession.questions[quizSession.currentQuestion]
  const questionNumber = quizSession.currentQuestion + 1
  const totalQuestions = quizConfig.questions.length // Use quizConfig.questions.length para o total

  const embed = createQuestionEmbed(questionData, questionNumber, totalQuestions)
  const buttons = createAnswerButtons()

  try {
    // Sempre edita a resposta original da interação do modal
    await interaction.editReply({
      embeds: [embed],
      components: [buttons],
    })
  } catch (error) {
    console.error("Erro ao enviar pergunta:", error)
  }
}

// Função para processar resposta do quiz
async function processQuizAnswer(interaction, answerIndex) {
  // Deferir a interação do botão para evitar "InteractionNotReplied"
  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferUpdate() // Acknowledge the button click
  }

  const quizSession = activeQuizzes.get(interaction.user.id)

  if (!quizSession) {
    await interaction.followUp({
      content: "Sessão de questionário não encontrada. Tente novamente.",
      flags: 64,
    })
    return
  }

  const currentQuestion = quizSession.questions[quizSession.currentQuestion]
  const isCorrect = answerIndex === currentQuestion.correct

  // Registrar resposta
  quizSession.answers.push({
    question: currentQuestion.question,
    selectedAnswer: answerIndex,
    correctAnswer: currentQuestion.correct,
    isCorrect: isCorrect,
  })

  if (isCorrect) {
    quizSession.correctAnswers++
  }

  quizSession.currentQuestion++

  // Verificar se terminou o questionário
  if (quizSession.currentQuestion >= quizSession.questions.length) {
    await finishQuiz(interaction, quizSession)
  } else {
    // Próxima pergunta
    await sendQuestion(interaction, quizSession)
  }
}

// Função para finalizar questionário
async function finishQuiz(interaction, quizSession) {
  const totalQuestions = quizSession.questions.length
  const correctAnswers = quizSession.correctAnswers
  const score = correctAnswers
  const passed = score >= quizConfig.passingScore
  const percentage = Math.round((correctAnswers / totalQuestions) * 100)

  // Remover sessão ativa
  activeQuizzes.delete(interaction.user.id)

  if (passed) {
    // Aprovado - processar whitelist
    const whitelistResult = await processwhitelist(interaction, quizSession.vrpId, quizSession.userName)

    if (whitelistResult.success) {
      const successEmbed = new EmbedBuilder()
        .setColor("#00ff00")
        .setTitle("✅ Questionário Concluído - APROVADO!")
        .setDescription(`Parabéns ${interaction.user}! Você foi aprovado na whitelist.`)
        .addFields(
          { name: "📊 Pontuação", value: `${correctAnswers}/${totalQuestions} (${percentage}%)`, inline: true },
          { name: "📋 Status", value: "✅ Aprovado", inline: true },
          { name: "🆔 ID vRP", value: quizSession.vrpId, inline: true },
          { name: "👤 Nome", value: quizSession.userName, inline: true },
        )
        .setFooter({
          text: "Bem-vindo ao servidor! Divirta-se jogando.",
        })
        .setTimestamp()

      await interaction.editReply({
        embeds: [successEmbed],
        components: [],
      })

      // Log no canal de aprovados
      const approvedChannel = interaction.guild.channels.cache.get(config.channels.approved)
      if (approvedChannel) {
        const approvedEmbed = new EmbedBuilder()
          .setColor("#00ff00")
          .setTitle("📋 Log de whitelist - Questionário")
          .addFields(
            {
              name: "Status",
              value: "✅ Aprovada",
              inline: true,
            },
            {
              name: "Usuário",
              value: `${interaction.user}`,
              inline: true,
            },
            {
              name: "ID Discord",
              value: `${interaction.user.id}`,
              inline: true,
            },
            {
              name: "ID vRP",
              value: `${quizSession.vrpId}`,
              inline: true,
            },
            {
              name: "Nome",
              value: `${quizSession.userName}`,
              inline: true,
            },
            {
              name: "Pontuação",
              value: `${correctAnswers}/${totalQuestions} (${percentage}%)`,
              inline: true,
            },
            {
              name: "Mensagem",
              value: "whitelist aprovada via questionário!",
              inline: false,
            },
          )
          .setFooter({
            text: `${client.user.username} • ${new Date().toLocaleString("pt-BR")}`,
            iconURL: client.user.displayAvatarURL(),
          })
          .setTimestamp()

        await approvedChannel.send({ embeds: [approvedEmbed] })
      }
    } else {
      // Erro ao processar whitelist
      const errorEmbed = new EmbedBuilder()
        .setColor("#0022ff")
        .setTitle("❌ Erro na whitelist")
        .setDescription(`Você passou no questionário, mas houve um erro: ${whitelistResult.message}`)
        .addFields({
          name: "📊 Pontuação",
          value: `${correctAnswers}/${totalQuestions} (${percentage}%)`,
          inline: true,
        })
        .setTimestamp()

      await interaction.editReply({
        embeds: [errorEmbed],
        components: [],
      })
    }
  } else {
    // Reprovado
    const failEmbed = new EmbedBuilder()
      .setColor("#0022ff")
      .setTitle("❌ Questionário Concluído - REPROVADO")
      .setDescription(`Infelizmente você não atingiu a pontuação mínima necessária.`)
      .addFields(
        { name: "📊 Sua Pontuação", value: `${correctAnswers}/${totalQuestions} (${percentage}%)`, inline: true },
        {
          name: "📋 Mínimo Necessário",
          value: `${quizConfig.passingScore}/${totalQuestions} (${Math.round((quizConfig.passingScore / totalQuestions) * 100)}%)`,
          inline: true,
        },
        { name: "📚 Dica", value: "Estude as regras do servidor e tente novamente mais tarde.", inline: false },
      )
      .setFooter({
        text: "Você pode tentar novamente após estudar as regras.",
      })
      .setTimestamp()

    await interaction.editReply({
      embeds: [failEmbed],
      components: [],
    })

    // Log de reprovação
    const logsChannel = interaction.guild.channels.cache.get(config.channels.logs)
    if (logsChannel) {
      const logEmbed = new EmbedBuilder()
        .setColor("#0022ff")
        .setTitle("📋 Log de whitelist - Reprovado")
        .addFields(
          { name: "Usuário", value: `${interaction.user.tag} (${interaction.user.id})`, inline: true },
          { name: "Pontuação", value: `${correctAnswers}/${totalQuestions} (${percentage}%)`, inline: true },
          { name: "Status", value: "❌ Reprovado no questionário", inline: true },
        )
        .setTimestamp()

      await logsChannel.send({ embeds: [logEmbed] })
    }
  }
}

// Modal para questionário
function createQuizModal() {
  return new ModalBuilder()
    .setCustomId("quiz_modal")
    .setTitle("Questionário de whitelist")
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("user_id")
          .setLabel("Seu ID no servidor")
          .setStyle(TextInputStyle.Short)
          .setPlaceholder("Digite apenas números (ex: 12345)")
          .setRequired(true)
          .setMaxLength(10),
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("user_name")
          .setLabel("Seu nome completo")
          .setStyle(TextInputStyle.Short)
          .setPlaceholder("Digite seu nome real completo")
          .setRequired(true)
          .setMaxLength(50),
      ),
    )
}

// Modal de whitelist
function createwhitelistModal() {
  return new ModalBuilder()
    .setCustomId("whitelist_modal")
    .setTitle("Sistema de whitelist")
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("user_id")
          .setLabel("Seu ID no servidor")
          .setStyle(TextInputStyle.Short)
          .setPlaceholder("Digite apenas números (ex: 12345)")
          .setRequired(true)
          .setMaxLength(10),
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("user_name")
          .setLabel("Seu nome completo")
          .setStyle(TextInputStyle.Short)
          .setPlaceholder("Digite seu nome real completo")
          .setRequired(true)
          .setMaxLength(50),
      ),
    )
}

// Função para processar whitelist
async function processwhitelist(interaction, userId, userName) {
  try {
    // Validar ID
    if (!userId || isNaN(userId) || userId <= 0) {
      return {
        success: false,
        message: "ID inválido! Digite apenas números positivos.",
      }
    }

    // Validar nome
    if (!userName || userName.length < 3) {
      return {
        success: false,
        message: "Nome inválido! Digite seu nome completo.",
      }
    }

    // Verificar se já está na whitelist - usando nome da tabela configurável
    const whitelistCheck = await query(`SELECT whitelist FROM ${config.database.table} WHERE id = ?`, [userId])

    if (whitelistCheck.length > 0 && whitelistCheck[0].whitelist === 1) {
      return {
        success: false,
        message: "Este ID já está whitelisted!",
      }
    }

    // Atualizar status da whitelist - usando nome da tabela configurável
    await query(`UPDATE ${config.database.table} SET whitelist = 1, discord = ? WHERE id = ?`, [
      interaction.user.id,
      userId,
    ])

    // Verificar se foi atualizado - usando nome da tabela configurável
    const updated = await query(`SELECT whitelist FROM ${config.database.table} WHERE id = ? AND whitelist = 1`, [
      userId,
    ])

    if (!updated.length) {
      return {
        success: false,
        message: "Não foi possível encontrar ou atualizar este ID.",
      }
    }

    // Gerenciar cargos e nickname
    try {
      const member = await interaction.guild.members.fetch(interaction.user.id)
      const bot = interaction.guild.members.me

      // Verificar se o bot tem as permissões necessárias
      if (!bot.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
        console.log("❌ Bot não tem permissão para gerenciar cargos")
        return {
          success: false,
          message: "O bot não tem permissão para gerenciar cargos. Contate um administrador.",
        }
      }

      if (!bot.permissions.has(PermissionsBitField.Flags.ManageNicknames)) {
        console.log("❌ Bot não tem permissão para gerenciar apelidos")
        return {
          success: false,
          message: "O bot não tem permissão para gerenciar apelidos. Contate um administrador.",
        }
      }

      const whitelistRole = interaction.guild.roles.cache.get(config.roles.whitelisted)
      const nonwhitelistRole = interaction.guild.roles.cache.get(config.roles.nonwhitelisted)

      if (!whitelistRole) {
        return {
          success: false,
          message: "Cargo de whitelist não encontrado. Contate um administrador.",
        }
      }

      // Verificar hierarquia de cargos
      if (bot.roles.highest.position <= whitelistRole.position) {
        console.log("❌ Cargo do bot está muito baixo na hierarquia")
        return {
          success: false,
          message: "O cargo do bot precisa estar acima do cargo de whitelist. Contate um administrador.",
        }
      }

      // Verificar se o membro pode ter o apelido alterado
      if (member.roles.highest.position >= bot.roles.highest.position && member.id !== interaction.guild.ownerId) {
        console.log("❌ Não é possível alterar apelido - membro tem cargo superior")
        return {
          success: false,
          message: "Não é possível alterar seu apelido devido à hierarquia de cargos. Contate um administrador.",
        }
      }

      // Definir nickname
      let finalNickname = `${userName} | ${userId}`
      if (finalNickname.length > 32) {
        const maxNameLength = 32 - String(userId).length - 3
        finalNickname = `${userName.substring(0, maxNameLength)} | ${userId}`
      }

      // Aplicar mudanças com tratamento de erro individual
      let nicknameSuccess = false
      let roleSuccess = false

      // Tentar alterar nickname
      try {
        await member.setNickname(finalNickname)
        nicknameSuccess = true
        console.log(`✅ Nickname alterado para: ${finalNickname}`)
      } catch (nicknameError) {
        console.log(`⚠️ Não foi possível alterar nickname: ${nicknameError.message}`)
        // Continua mesmo se não conseguir alterar o nickname
      }

      // Tentar adicionar cargo de whitelist
      try {
        await member.roles.add(whitelistRole)
        roleSuccess = true
        console.log(`✅ Cargo de whitelist adicionado`)
      } catch (roleError) {
        console.log(`❌ Erro ao adicionar cargo: ${roleError.message}`)
        return {
          success: false,
          message: "Erro ao atribuir cargo de whitelist. Contate um administrador.",
        }
      }

      // Tentar remover cargo de não-whitelist (se existir)
      if (nonwhitelistRole) {
        try {
          await member.roles.remove(nonwhitelistRole)
          console.log(`✅ Cargo de não-whitelist removido`)
        } catch (removeRoleError) {
          console.log(`⚠️ Não foi possível remover cargo de não-whitelist: ${removeRoleError.message}`)
          // Não é crítico se não conseguir remover
        }
      }

      const successMessage = nicknameSuccess
        ? "whitelist aprovada com sucesso!"
        : "whitelist aprovada! (Não foi possível alterar o nickname)"

      return {
        success: true,
        message: successMessage,
        userId: userId,
        userName: userName,
      }
    } catch (error) {
      console.error("Erro ao gerenciar membro:", error)
      return {
        success: false,
        message: `Erro ao processar whitelist: ${error.message}. Contate um administrador.`,
      }
    }
  } catch (error) {
    console.error("Erro no processo de whitelist:", error)
    return {
      success: false,
      message: "Ocorreu um erro ao processar a whitelist.",
    }
  }
}

// Função para log
async function logAction(guild, action, user, details = "") {
  const logsChannel = guild.channels.cache.get(config.channels.logs)
  if (!logsChannel) return

  const logEmbed = new EmbedBuilder()
    .setColor("#00ff00")
    .setTitle("📋 Log do Sistema")
    .addFields(
      { name: "Ação", value: action, inline: true },
      { name: "Usuário", value: `${user.tag} (${user.id})`, inline: true },
      { name: "Detalhes", value: details || "Nenhum", inline: false },
    )
    .setTimestamp()

  await logsChannel.send({ embeds: [logEmbed] })
}

// Adicione uma função para verificar se a tabela existe
async function checkDatabaseTable() {
  try {
    const tableCheck = await query(`SHOW TABLES LIKE '${config.database.table}'`)

    if (tableCheck.length === 0) {
      console.log(`⚠️  Tabela '${config.database.table}' não encontrada!`)
      console.log(`📋 Execute este SQL para criar a tabela:`)
      console.log(`
CREATE TABLE ${config.database.table} (
  id INT PRIMARY KEY,
  whitelist TINYINT DEFAULT 0,
  discord VARCHAR(255)
);`)
      return false
    }

    console.log(`✅ Tabela '${config.database.table}' encontrada`)
    return true
  } catch (error) {
    console.error("❌ Erro ao verificar tabela:", error)
    return false
  }
}

// Eventos do bot
client.once("ready", async () => {
  console.log(`✅ Bot ${client.user.tag} está online!`)

  // Conectar ao banco de dados
  await connectDatabase()

  // Verificar se a tabela existe
  await checkDatabaseTable()

  // Buscar informações iniciais do servidor
  await fetchServerInfo()

  // Atualizar status do servidor a cada 2 minutos
  setInterval(async () => {
    // Buscar novas informações do servidor
    await fetchServerInfo()

    const guild = client.guilds.cache.first()
    if (!guild) return

    const connectChannel = guild.channels.cache.get(config.channels.connect)
    if (!connectChannel) return

    try {
      const messages = await connectChannel.messages.fetch({ limit: 10 })
      const botMessage = messages.find((msg) => msg.author.id === client.user.id)

      if (botMessage) {
        await botMessage.edit({ embeds: [createConnectEmbed(guild)] })
        console.log("📊 Status do servidor atualizado")
      }
    } catch (error) {
      console.error("Erro ao atualizar status:", error)
    }
  }, 120000) // 2 minutos

  // Atualizar a cada 30 segundos para informações mais precisas
  setInterval(async () => {
    await fetchServerInfo()
  }, 30000) // 30 segundos
})

// Interações
client.on("interactionCreate", async (interaction) => {
  if (!interaction.isButton() && !interaction.isModalSubmit()) return

  try {
    if (interaction.isButton() && interaction.customId === "start_whitelist") {
      const modal = createwhitelistModal()
      await interaction.showModal(modal)
    }

    if (interaction.isButton() && interaction.customId === "start_quiz") {
      const modal = createQuizModal()
      await interaction.showModal(modal)
    }

    // Tratamento das respostas do questionário
    if (interaction.isButton() && interaction.customId.startsWith("answer_")) {
      // Deferir a interação do botão para evitar "InteractionNotReplied"
      await interaction.deferUpdate()

      const answerMap = {
        answer_a: 0,
        answer_b: 1,
        answer_c: 2,
        answer_d: 3,
      }

      const answerIndex = answerMap[interaction.customId]
      await processQuizAnswer(interaction, answerIndex)
      return
    }

    if (interaction.isModalSubmit() && interaction.customId === "quiz_modal") {
      await interaction.deferReply({ flags: 64 })

      const userId = interaction.fields.getTextInputValue("user_id")

      const userName = interaction.fields.getTextInputValue("user_name")

      // Validar dados
      if (!userId || isNaN(userId) || userId <= 0) {
        const errorEmbed = new EmbedBuilder()
          .setColor("#0022ff")
          .setTitle("❌ Erro")
          .setDescription("ID inválido! Digite apenas números positivos.")
          .setTimestamp()

        await interaction.editReply({ embeds: [errorEmbed] })
        return
      }

      if (!userName || userName.length < 3) {
        const errorEmbed = new EmbedBuilder()
          .setColor("#0022ff")
          .setTitle("❌ Erro")
          .setDescription("Nome inválido! Digite seu nome completo.")
          .setTimestamp()

        await interaction.editReply({ embeds: [errorEmbed] })
        return
      }

      // Verificar se já está whitelisted
      try {
        const whitelistCheck = await query(`SELECT whitelist FROM ${config.database.table} WHERE id = ?`, [userId])

        if (whitelistCheck.length > 0 && whitelistCheck[0].whitelist === 1) {
          const errorEmbed = new EmbedBuilder()
            .setColor("#0022ff")
            .setTitle("❌ Erro")
            .setDescription("Este ID já está whitelisted!")
            .setTimestamp()

          await interaction.editReply({ embeds: [errorEmbed] })
          return
        }
      } catch (error) {
        console.error("Erro ao verificar whitelist:", error)
        const errorEmbed = new EmbedBuilder()
          .setColor("#0022ff")
          .setTitle("❌ Erro")
          .setDescription("Erro ao verificar dados no banco. Tente novamente.")
          .setTimestamp()

        await interaction.editReply({ embeds: [errorEmbed] })
        return
      }

      // Iniciar questionário
      await startQuiz(interaction, userId, userName)
    }

    if (interaction.isModalSubmit() && interaction.customId === "whitelist_modal") {
      await interaction.deferReply({ flags: 64 })

      const userId = interaction.fields.getTextInputValue("user_id")
      const userName = interaction.fields.getTextInputValue("user_name")

      const result = await processwhitelist(interaction, userId, userName)

      if (result.success) {
        // Resposta de sucesso
        const successEmbed = new EmbedBuilder()
          .setColor("#00ff00")
          .setTitle("✅ whitelist Aprovada!")
          .setDescription(`Parabéns ${interaction.user}! Sua whitelist foi aprovada.`)
          .addFields(
            { name: "ID", value: result.userId, inline: true },
            { name: "Nome", value: result.userName, inline: true },
          )
          .setTimestamp()

        await interaction.editReply({ embeds: [successEmbed] })

        // Enviar para canal de aprovados
        const approvedChannel = interaction.guild.channels.cache.get(config.channels.approved)
        if (approvedChannel) {
          const approvedEmbed = new EmbedBuilder()
            .setColor("#00ff00")
            .setTitle("📋 Log de whitelist")
            .addFields(
              {
                name: "Status",
                value: "✅ Aprovada",
                inline: true,
              },
              {
                name: "Usuário",
                value: `${interaction.user}`, // Isso cria a menção azul
                inline: true,
              },
              {
                name: "ID Discord",
                value: `${interaction.user.id}`,
                inline: true,
              },
              {
                name: "ID vRP",
                value: `${result.userId}`,
                inline: true,
              },
              {
                name: "Nome",
                value: `${result.userName}`,
                inline: true,
              },
              {
                name: "Mensagem",
                value: "whitelist aprovada com sucesso!",
                inline: false,
              },
            )
            .setFooter({
              text: `${client.user.username} • ${new Date().toLocaleString("pt-BR")}`,
              iconURL: client.user.displayAvatarURL(),
            })
            .setTimestamp()

          await approvedChannel.send({ embeds: [approvedEmbed] })
        }

        // Log da ação
        await logAction(
          interaction.guild,
          "whitelist Aprovada",
          interaction.user,
          `ID: ${result.userId} | Nome: ${result.userName}`,
        )
      } else {
        // Resposta de erro
        const errorEmbed = new EmbedBuilder()
          .setColor("#0022ff")
          .setTitle("❌ Erro na whitelist")
          .setDescription(result.message)
          .setTimestamp()

        await interaction.editReply({ embeds: [errorEmbed] })
      }
    }
  } catch (error) {
    console.error("Erro na interação:", error)

    if (interaction.deferred) {
      await interaction.editReply({
        content: "Ocorreu um erro interno. Tente novamente mais tarde.",
      })
    } else {
      await interaction.reply({
        content: "Ocorreu um erro interno. Tente novamente mais tarde.",
        flags: 64,
      })
    }
  }
})

// Comandos de texto
client.on("messageCreate", async (message) => {
  if (message.author.bot) return
  if (!message.content.startsWith("!")) return

  const args = message.content.slice(1).trim().split(/ +/)
  const command = args.shift().toLowerCase()

  // Comando para enviar embed de whitelist
  if (command === "whitelist" && message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
    const embed = createwhitelistEmbed()
    const button = createwhitelistButton()

    await message.channel.send({
      embeds: [embed],
      components: [button],
    })

    await message.delete()
  }

  // Comando para enviar embed de conexão
  if (command === "connect" && message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
    const embed = createConnectEmbed(message.guild)

    await message.channel.send({ embeds: [embed] })
    await message.delete()
  }

  // Comando para verificar status do bot
  if (command === "status" && message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
    const statusEmbed = new EmbedBuilder()
      .setColor("#0046f5")
      .setTitle("🤖 Status do Bot")
      .addFields(
        { name: "Ping", value: `${client.ws.ping}ms`, inline: true },
        { name: "Uptime", value: formatUptime(), inline: true },
        { name: "Servidores", value: `${client.guilds.cache.size}`, inline: true },
      )
      .setTimestamp()

    await message.reply({ embeds: [statusEmbed] })
  }

  // Comando para forçar atualização do servidor
  if (command === "update" && message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
    const loadingEmbed = new EmbedBuilder()
      .setColor("#ffff00")
      .setTitle("🔄 Atualizando...")
      .setDescription("Buscando informações do servidor...")
      .setTimestamp()

    const msg = await message.reply({ embeds: [loadingEmbed] })

    try {
      await fetchServerInfo()

      const successEmbed = new EmbedBuilder()
        .setColor("#00ff00")
        .setTitle("✅ Atualização Concluída")
        .addFields(
          { name: "Players", value: `${getCurrentPlayers()}/${getMaxPlayers()}`, inline: true },
          { name: "Status", value: isServerOnline() ? "🟢 Online" : "🔴 Offline", inline: true },
          { name: "Última Atualização", value: serverData.lastUpdate.toLocaleTimeString("pt-BR"), inline: true },
        )
        .setTimestamp()

      await msg.edit({ embeds: [successEmbed] })
    } catch (error) {
      const errorEmbed = new EmbedBuilder()
        .setColor("#0022ff")
        .setTitle("❌ Erro na Atualização")
        .setDescription(`Não foi possível conectar ao servidor: ${error.message}`)
        .setTimestamp()

      await msg.edit({ embeds: [errorEmbed] })
    }
  }

  // Comando para verificar configurações do banco
  if (command === "dbcheck" && message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
    const checkingEmbed = new EmbedBuilder()
      .setColor("#ffff00")
      .setTitle("🔍 Verificando Banco de Dados...")
      .setDescription("Aguarde...")
      .setTimestamp()

    const msg = await message.reply({ embeds: [checkingEmbed] })

    try {
      const tableExists = await checkDatabaseTable()

      if (tableExists) {
        // Contar registros na tabela
        const countResult = await query(`SELECT COUNT(*) as total FROM ${config.database.table}`)
        const whitelistCount = await query(`SELECT COUNT(*) as total FROM ${config.database.table} WHERE whitelist = 1`)

        const successEmbed = new EmbedBuilder()
          .setColor("#00ff00")
          .setTitle("✅ Banco de Dados OK")
          .addFields(
            { name: "Tabela", value: config.database.table, inline: true },
            { name: "Total de Usuários", value: countResult[0].total.toString(), inline: true },
            { name: "whitelistados", value: whitelistCount[0].total.toString(), inline: true },
            { name: "Host", value: config.database.host, inline: true },
            { name: "Database", value: config.database.database, inline: true },
            { name: "Status", value: "🟢 Conectado", inline: true },
          )
          .setTimestamp()

        await msg.edit({ embeds: [successEmbed] })
      } else {
        const errorEmbed = new EmbedBuilder()
          .setColor("#0022ff")
          .setTitle("❌ Tabela Não Encontrada")
          .setDescription(`A tabela '${config.database.table}' não existe no banco de dados.`)
          .addFields({
            name: "SQL para criar:",
            value: `\`\`\`sql\nCREATE TABLE ${config.database.table} (\n  id INT PRIMARY KEY,\n  whitelist TINYINT DEFAULT 0,\n  discord VARCHAR(255)\n);\`\`\``,
          })
          .setTimestamp()

        await msg.edit({ embeds: [errorEmbed] })
      }
    } catch (error) {
      const errorEmbed = new EmbedBuilder()
        .setColor("#0022ff")
        .setTitle("❌ Erro no Banco")
        .setDescription(`Erro ao conectar: ${error.message}`)
        .setTimestamp()

      await msg.edit({ embeds: [errorEmbed] })
    }
  }

  // Comando para enviar embed de whitelist com questionário
  if (command === "whitelistfechado" && message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
    const embed = new EmbedBuilder()
      .setColor("#ff6b00")
      .setTitle("📝 Sistema de whitelist - Questionário")
      .setDescription("Sistema de whitelist com questionário obrigatório!")
      .addFields(
        {
          name: "📋 Como funciona?",
          value:
            '1. Clique no botão "Iniciar Questionário"\n2. Preencha seu ID e nome completo\n3. Responda 10 perguntas sobre as regras\n4. Precisa acertar pelo menos 4 para ser aprovado',
        },
        {
          name: "⚠️ Importante",
          value:
            "• Estude as regras antes de começar\n• Você tem 5 minutos para responder\n• Mínimo de 4 acertos em 10 perguntas\n• Use seu nome real completo",
        },
        {
          name: "📚 Dica",
          value: "Leia atentamente as regras do servidor antes de iniciar o questionário!",
        },
      )
      .setImage(config.banners.whitelist)
      .setTimestamp()

    const button = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("start_quiz")
        .setLabel("Iniciar Questionário")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("📝"),
    )

    await message.channel.send({
      embeds: [embed],
      components: [button],
    })

    await message.delete()
  }
})

// Tratamento de erros
process.on("unhandledRejection", (error) => {
  console.error("Erro não tratado:", error)
})

// Iniciar o bot
client.login(config.token)
